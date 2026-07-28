class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo.componentStack);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#0B1220] text-white">
          <div className="text-center p-8 bg-[#111827] rounded-xl">
            <h1 className="text-2xl font-bold text-red-500 mb-4">Profile Malfunction</h1>
            <button onClick={() => window.location.reload()} className="px-4 py-2 bg-blue-600 rounded-lg hover:bg-blue-700">
              Reload Twin
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function SchoolApp() {
  const [school, setSchool] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');

    if (!id) {
      setError('No school ID specified. Add ?id=X to the URL.');
      setLoading(false);
      return;
    }

    fetch('/api/schools')
      .then(r => {
        if (!r.ok) throw new Error('API returned ' + r.status);
        return r.json();
      })
      .then(data => {
        const s = data.schools.find(s => String(s.id) === String(id));
        if (!s) throw new Error('School #' + id + ' not found in database.');
        setSchool(s);
        setLoading(false);
      })
      .catch(e => { setError(e.message); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1220] flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <div className="text-sm text-gray-400">Loading school digital twin...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0B1220] flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="icon-triangle-alert text-4xl text-red-500 mb-4"></div>
          <h2 className="text-xl font-bold text-white mb-2">Could Not Load School</h2>
          <p className="text-sm text-gray-400 mb-4">{error}</p>
          <div className="flex gap-3 justify-center">
            <a href="/dashboard.html" className="px-4 py-2 bg-blue-600 rounded-lg hover:bg-blue-700 text-sm text-white">
              Back to Dashboard
            </a>
            <button onClick={() => window.location.reload()} className="px-4 py-2 bg-gray-700 rounded-lg hover:bg-gray-600 text-sm text-white">
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  try {
    return (
      <div className="min-h-screen bg-[#0B1220] flex flex-col" data-name="school-app" data-file="school-app.js">
        <SchoolTopbar schoolName={school.name} schoolId={school.id} />
        
        <div className="flex-1 overflow-y-auto pb-24 pt-16">
          <SchoolHero school={school} />
          
          <div className="max-w-7xl mx-auto px-6 py-8 space-y-12">
            <SchoolAIAnalysis school={school} />
            <SchoolInfrastructure school={school} />
            <SchoolWalkthrough school={school} />
            <SchoolTimeline school={school} />
          </div>
        </div>
      </div>
    );
  } catch (err) {
    console.error('SchoolApp error:', err);
    return null;
  }
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <ErrorBoundary>
    <SchoolApp />
  </ErrorBoundary>
);
