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
      return (          <div className="min-h-screen flex items-center justify-center bg-surface-deepest text-text-primary">
          <div className="text-center p-8 bg-surface-elevated rounded-xl">
            <h1 className="text-2xl font-bold text-status-critical mb-4">Profile Malfunction</h1>
            <button onClick={() => window.location.reload()} className="px-4 py-2 bg-brand-blue rounded-lg hover:bg-brand-blue-deep">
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

    fetch((window.KEDIS_API_BASE || (window.location.origin.includes('localhost') ? '' : 'https://kedis-api.kipkiruigideon890.workers.dev')) + '/api/schools', { credentials: 'include', headers: (window.kedisAuthHeaders && window.kedisAuthHeaders()) || {} })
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
      <div className="min-h-screen bg-surface-deepest flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-2 border-brand-blue border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <div className="text-sm text-text-tertiary">Loading school digital twin...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-surface-deepest flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="icon-triangle-alert text-4xl text-status-critical mb-4"></div>
          <h2 className="text-xl font-bold text-text-primary mb-2">Could Not Load School</h2>
          <p className="text-sm text-text-tertiary mb-4">{error}</p>
          <div className="flex gap-3 justify-center">
            <a href="/dashboard.html" className="px-4 py-2 bg-brand-blue rounded-lg hover:bg-brand-blue-deep text-sm text-white">
              Back to Dashboard
            </a>
            <button onClick={() => window.location.reload()} className="px-4 py-2 bg-surface-hover rounded-lg hover:bg-surface-elevated text-sm text-text-primary">
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  try {
    return (
      <div className="min-h-screen bg-surface-deepest flex flex-col" data-name="school-app" data-file="school-app.js">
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
