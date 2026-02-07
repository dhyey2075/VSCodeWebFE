import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';

export default function Home() {
  const apiUrl = import.meta.env.VITE_API_URL;
  const token = localStorage.getItem('token');
  const [workspaces, setWorkspaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchWorkspaces = async () => {
      const res = await fetch(`${apiUrl}/api/workspace`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setLoading(false);
        localStorage.removeItem('token');
        navigate('/signin');
        return;
      }
      const data = await res.json();
      setWorkspaces(data.data);
      setLoading(false);
    };
    fetchWorkspaces();
  }, [token]);

  const handleCreateWorkspace = async() => {
    const res = await fetch(`${apiUrl}/api/workspace`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      return;
    }
    const data = await res.json();
    setWorkspaces([...workspaces, data.data]);
  };

  const handleWorkspaceClick = (id) => {
    navigate(`/workspace/${id}`);
  };

  return (
    <div className="flex min-h-svh items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Welcome</CardTitle>
          <CardDescription>
            {token ? <>
              {workspaces.length > 0 ? (
                <div>
                  <h2 className='text-lg font-bold text-center'>Your Workspaces</h2>
                  <ul>
                    <li className='flex justify-between'>
                      <span>ID</span>
                      <span>Last Active</span>
                    </li>
                    {workspaces.map((workspace) => (<>
                    <div onClick={() => handleWorkspaceClick(workspace.id)} className='border border-gray-300 rounded-md p-2 m-1 hover:bg-gray-100 hover:cursor-pointer'>
                    <li className='flex justify-between' key={workspace.id}>
                        <span>{workspace.id}</span>
                        <span>{new Date(workspace.lastActiveAt).toLocaleString()}</span>
                      </li>
                    </div>
                    </>))}
                  </ul>
                </div>
                ) : (
                  <>
                  <p>No workspaces found. Create a new workspace to get started.</p>
                  <Button onClick={handleCreateWorkspace}>
                    <div>Create Workspace</div>
                  </Button>
                  <Button onClick={() => {
                    localStorage.removeItem('token');
                    navigate('/signin');
                  }}>Sign out</Button>
                </>
              )}
            </> : 'Sign in or create an account to continue.'}
          </CardDescription>
        </CardHeader>
        {!token && (
          <CardFooter className="flex gap-3">
            <Button asChild className="flex-1">
              <Link to="/signin">Sign in</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1">
              <Link to="/signup">Sign up</Link>
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}
