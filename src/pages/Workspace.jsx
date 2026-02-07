import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { ChevronRight, ChevronDown, Folder, FolderOpen, Loader2, PowerOff } from 'lucide-react';
import { FileIcon } from '@/components/FileIcon';
import { Button } from '@/components/ui/button';
import 'xterm/css/xterm.css';

function getApiBase() {
  const apiUrl = import.meta.env.VITE_API_URL || '';
  return apiUrl || `${window.location.protocol}//${window.location.host}`;
}

const Workspace = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const token = localStorage.getItem('token');

  const [treeData, setTreeData] = useState({});
  const [expandedPaths, setExpandedPaths] = useState(new Set(['/']));
  const [openFilePath, setOpenFilePath] = useState(null);
  const [openFileContent, setOpenFileContent] = useState('');
  const [dirty, setDirty] = useState(false);
  const [loadingPath, setLoadingPath] = useState(null);
  /** 'idle' | 'setting_up' | 'ready' | 'error' */
  const [setupStatus, setSetupStatus] = useState('idle');
  const [setupError, setSetupError] = useState(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const terminalRef = useRef(null);
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const fitAddonRef = useRef(null);
  const treeDataRef = useRef({});
  const expandedPathsRef = useRef(new Set(['/']));

  const apiBase = getApiBase();

  const sendFilesList = useCallback((path) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'files.list', payload: { workspaceId: id, path: path || '/' } }));
    }
  }, [id]);

  const fetchFile = useCallback(async (path) => {
    const res = await fetch(`${apiBase}/api/workspace/${id}/files?path=${encodeURIComponent(path)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.type === 'file' ? data.content : null;
  }, [apiBase, id, token]);

  const saveFile = useCallback(async (path, content) => {
    const res = await fetch(`${apiBase}/api/workspace/${id}/files?path=${encodeURIComponent(path)}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
    return res.ok;
  }, [apiBase, id, token]);

  const handleDisconnectAndStop = useCallback(async () => {
    setDisconnecting(true);
    try {
      const res = await fetch(`${apiBase}/api/workspace/${id}/container/stop`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        wsRef.current?.close();
        navigate('/', { replace: true });
      } else {
        const data = await res.json().catch(() => ({}));
        setSetupError(data.message || 'Failed to stop container');
      }
    } catch (err) {
      setSetupError(err.message || 'Failed to stop container');
    } finally {
      setDisconnecting(false);
    }
  }, [apiBase, id, token, navigate]);

  useEffect(() => {
    treeDataRef.current = treeData;
  }, [treeData]);
  useEffect(() => {
    expandedPathsRef.current = expandedPaths;
  }, [expandedPaths]);

  useEffect(() => {
    if (!id || !token || !containerRef.current) return;

    const wsBase = apiBase.startsWith('https') ? apiBase.replace(/^https/, 'wss') : apiBase.replace(/^http/, 'ws');
    const wsUrl = `${wsBase}/ws?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    const term = new Terminal({
      cursorBlink: true,
      convertEol: true,
      theme: { background: '#0f172a', foreground: '#e2e8f0' },
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    fitAddonRef.current = fitAddon;
    term.open(containerRef.current);
    terminalRef.current = term;

    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'terminal.resize', payload: { cols: term.cols, rows: term.rows } }));
      }
    });
    resizeObserver.observe(containerRef.current);

    ws.onopen = () => {
      setSetupStatus('setting_up');
      setSetupError(null);
      ws.send(JSON.stringify({ type: 'terminal.attach', payload: { workspaceId: id } }));
      setLoadingPath('/');
      sendFilesList('/');
      fitAddon.fit();
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'terminal.attached') {
          setSetupStatus('ready');
          fitAddon.fit();
          ws.send(JSON.stringify({ type: 'terminal.resize', payload: { cols: term.cols, rows: term.rows } }));
        }
        if (msg.type === 'error' && msg.payload?.message) {
          setSetupStatus('error');
          setSetupError(msg.payload.message);
        }
        if (msg.type === 'terminal.output' && msg.payload?.data) term.write(msg.payload.data);
        if (msg.type === 'files.list.result' && msg.payload?.workspaceId === id) {
          const path = msg.payload.path || '/';
          setTreeData((prev) => ({ ...prev, [path]: msg.payload.entries || [] }));
          setLoadingPath((p) => (p === path ? null : p));
        }
        if (msg.type === 'files.changed' && msg.payload?.workspaceId === id) {
          expandedPathsRef.current.forEach((p) => sendFilesList(p));
        }
      } catch {}
    };

    ws.onerror = () => term.writeln('\r\n\x1b[31mWebSocket error.\x1b[m');
    ws.onclose = () => term.writeln('\r\n\x1b[33mTerminal disconnected.\x1b[m');
    term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'terminal.input', payload: { data } }));
      }
    });

    return () => {
      resizeObserver.disconnect();
      ws.close();
      wsRef.current = null;
      term.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
    };
  }, [id, token, apiBase, sendFilesList]);

  const toggleFolder = (path) => {
    const next = path === '/' ? '/' : (path.startsWith('/') ? path : `/${path}`);
    setExpandedPaths((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(next)) nextSet.delete(next);
      else {
        nextSet.add(next);
        if (!treeDataRef.current[next]) {
          setLoadingPath(next);
          sendFilesList(next);
        }
      }
      return nextSet;
    });
  };

  const openFile = async (path) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    setOpenFilePath(normalized);
    setLoadingPath(normalized);
    const content = await fetchFile(normalized);
    setOpenFileContent(content ?? '');
    setDirty(false);
    setLoadingPath(null);
  };

  const handleEditorChange = (value) => {
    setOpenFileContent(value ?? '');
    setDirty(true);
  };

  const handleSave = useCallback(async () => {
    if (!openFilePath || !dirty) return;
    const ok = await saveFile(openFilePath, openFileContent);
    if (ok) setDirty(false);
  }, [openFilePath, openFileContent, dirty, saveFile]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSave]);

  function renderTreeEntries(parentPath, depth = 0) {
    const pathKey = parentPath || '/';
    const entries = treeData[pathKey] || [];
    const loading = loadingPath === pathKey;
    return (
      <ul className="select-none" style={{ paddingLeft: depth ? 12 : 0 }}>
        {loading && depth === 0 && (
          <li className="px-2 py-1 text-xs text-muted-foreground">Loading…</li>
        )}
        {entries.map((e) => {
          const fullPath = pathKey === '/' ? `/${e.name}` : `${pathKey}/${e.name}`;
          const isExpanded = expandedPaths.has(fullPath);
          if (e.type === 'directory') {
            return (
              <li key={fullPath}>
                <button
                  type="button"
                  onClick={() => toggleFolder(fullPath)}
                  className="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-sm hover:bg-muted"
                  style={{ paddingLeft: 8 + depth * 12 }}
                >
                  {isExpanded ? (
                    <ChevronDown className="h-4 w-4 shrink-0" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0" />
                  )}
                  {isExpanded ? (
                    <FolderOpen className="h-4 w-4 shrink-0 text-amber-500" />
                  ) : (
                    <Folder className="h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  <span className="truncate">{e.name}</span>
                </button>
                {isExpanded && renderTreeEntries(fullPath, depth + 1)}
              </li>
            );
          }
          return (
            <li key={fullPath}>
              <button
                type="button"
                onClick={() => openFile(fullPath)}
                className={`flex w-full items-center gap-1 rounded px-2 py-1 text-left text-sm hover:bg-muted ${openFilePath === fullPath ? 'bg-muted' : ''}`}
                style={{ paddingLeft: 8 + depth * 12 + 20 }}
              >
                <FileIcon name={e.name} />
                <span className="truncate">{e.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  const language = openFilePath?.split('.').pop() || 'plaintext';

  const showSetupOverlay = setupStatus === 'setting_up' || setupStatus === 'error';

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-background">
      {showSetupOverlay && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-background/95 backdrop-blur-sm">
          {setupStatus === 'setting_up' && (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-lg font-medium text-foreground">Setting up your VS Code…</p>
              <p className="text-sm text-muted-foreground">Starting container and terminal…</p>
            </>
          )}
          {setupStatus === 'error' && (
            <>
              <p className="text-lg font-medium text-destructive">Something went wrong</p>
              <p className="max-w-md text-center text-sm text-muted-foreground">{setupError}</p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => navigate('/', { replace: true })}>
                  Go home
                </Button>
                <Button variant="default" onClick={() => { setSetupStatus('idle'); setSetupError(null); window.location.reload(); }}>
                  Retry
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      <Group orientation="vertical" className="flex-1 flex">
        <Panel id="main" defaultSize="70" minSize="25" className="flex min-h-0 flex-col">
          <Group orientation="horizontal" className="flex-1 flex min-h-0">
            <Panel id="explorer" defaultSize="20" minSize="12" maxSize="45" className="flex flex-col min-h-0">
              <div className="border-b px-2 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Explorer
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto py-1">{renderTreeEntries('/')}</div>
            </Panel>
            <Separator className="w-1 bg-border [&[data-separator]]:hover:bg-primary/20 [&[data-separator]]:data-[resize-handle-active]:bg-primary/30 transition-colors" />
            <Panel id="editor" defaultSize="80" minSize="30" className="flex flex-col min-h-0">
              {openFilePath ? (
                <>
                  <div className="flex items-center border-b px-2 py-1 text-sm text-muted-foreground">
                    <FileIcon name={openFilePath} className="mr-2" />
                    <span className="truncate">{openFilePath}</span>
                    {dirty && <span className="ml-2 text-amber-500">•</span>}
                  </div>
                  <div className="min-h-0 flex-1">
                    <Editor
                      height="100%"
                      language={language}
                      value={openFileContent}
                      onChange={handleEditorChange}
                      theme="vs-dark"
                      options={{
                        minimap: { enabled: true },
                        fontSize: 14,
                        wordWrap: 'on',
                        semanticHighlighting: { enabled: true },
                        bracketPairColorization: { enabled: true },
                      }}
                    />
                  </div>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center text-muted-foreground">
                  Open a file from the explorer
                </div>
              )}
            </Panel>
          </Group>
        </Panel>
        <Separator className="h-1 bg-border [&[data-separator]]:hover:bg-primary/20 [&[data-separator]]:data-[resize-handle-active]:bg-primary/30 transition-colors" />
        <Panel id="terminal" defaultSize="30" minSize="12" maxSize="70" className="flex flex-col min-h-0">
          <div className="flex items-center justify-between border-b px-2 py-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Terminal
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 text-xs text-muted-foreground hover:text-destructive"
              onClick={handleDisconnectAndStop}
              disabled={disconnecting || setupStatus !== 'ready'}
            >
              <PowerOff className="h-3.5 w-3.5" />
              {disconnecting ? 'Stopping…' : 'Disconnect & stop container'}
            </Button>
          </div>
          <div ref={containerRef} className="min-h-0 flex-1 bg-slate-900 p-2" />
        </Panel>
      </Group>
    </div>
  );
};

export default Workspace;
