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
  try {
    return (
      <div className="min-h-screen bg-[#0B1220] flex flex-col" data-name="school-app" data-file="school-app.js">
        <SchoolTopbar />
        
        <div className="flex-1 overflow-y-auto pb-24 pt-16">
          <SchoolHero />
          
          <div className="max-w-7xl mx-auto px-6 py-8 space-y-12">
            <SchoolAIAnalysis />
            <SchoolInfrastructure />
            <SchoolWalkthrough />
            <SchoolTimeline />
          </div>
        </div>
      </div>
    );
  } catch (error) {
    console.error('SchoolApp error:', error);
    return null;
  }
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <ErrorBoundary>
    <SchoolApp />
  </ErrorBoundary>
);