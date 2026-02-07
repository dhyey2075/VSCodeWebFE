import {
  File,
  FileCode,
  FileJson,
  FileText,
  FileImage,
  FileType,
  FileSpreadsheet,
  FileArchive,
} from 'lucide-react';

const EXTENSION_MAP = {
  js: { Icon: FileCode, className: 'text-amber-400' },
  jsx: { Icon: FileCode, className: 'text-cyan-400' },
  ts: { Icon: FileCode, className: 'text-blue-500' },
  tsx: { Icon: FileCode, className: 'text-cyan-500' },
  mjs: { Icon: FileCode, className: 'text-amber-400' },
  cjs: { Icon: FileCode, className: 'text-amber-400' },
  json: { Icon: FileJson, className: 'text-amber-300' },
  jsonc: { Icon: FileJson, className: 'text-amber-300' },
  html: { Icon: FileCode, className: 'text-orange-400' },
  htm: { Icon: FileCode, className: 'text-orange-400' },
  css: { Icon: FileCode, className: 'text-pink-400' },
  scss: { Icon: FileCode, className: 'text-pink-400' },
  sass: { Icon: FileCode, className: 'text-pink-400' },
  less: { Icon: FileCode, className: 'text-blue-400' },
  md: { Icon: FileText, className: 'text-slate-300' },
  mdx: { Icon: FileText, className: 'text-amber-300' },
  txt: { Icon: FileText, className: 'text-muted-foreground' },
  yaml: { Icon: FileCode, className: 'text-purple-300' },
  yml: { Icon: FileCode, className: 'text-purple-300' },
  xml: { Icon: FileCode, className: 'text-green-400' },
  svg: { Icon: FileImage, className: 'text-orange-300' },
  png: { Icon: FileImage, className: 'text-emerald-400' },
  jpg: { Icon: FileImage, className: 'text-emerald-400' },
  jpeg: { Icon: FileImage, className: 'text-emerald-400' },
  gif: { Icon: FileImage, className: 'text-pink-400' },
  webp: { Icon: FileImage, className: 'text-emerald-400' },
  ico: { Icon: FileImage, className: 'text-amber-400' },
  csv: { Icon: FileSpreadsheet, className: 'text-green-500' },
  zip: { Icon: FileArchive, className: 'text-amber-500' },
  env: { Icon: FileType, className: 'text-lime-400' },
};

export function FileIcon({ name, className = '' }) {
  const ext = name?.split('.').pop()?.toLowerCase() || '';
  const config = EXTENSION_MAP[ext] || { Icon: File, className: 'text-muted-foreground' };
  const Icon = config.Icon;
  return <Icon className={`h-4 w-4 shrink-0 ${config.className} ${className}`} />;
}
