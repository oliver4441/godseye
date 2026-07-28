function SchoolTopbar({ schoolName, schoolId }) {
  return (
    <div className="h-16 bg-[#111827]/90 backdrop-blur-md border-b border-gray-800 fixed top-0 w-full z-50 flex items-center justify-between px-6" data-name="SchoolTopbar" data-file="components/SchoolTopbar.js">
      <div className="flex items-center space-x-4">
        <a href="/dashboard.html" className="flex items-center text-gray-400 hover:text-white transition-colors">
          <div className="icon-arrow-left mr-2"></div> Dashboard
        </a>
        <div className="w-px h-6 bg-gray-700"></div>
        <span className="font-bold text-white tracking-wider flex items-center">
          <img src="/assets/192.png" alt="KEDIS" className="w-5 h-5 object-contain mr-2" /> KEDIS
        </span>
        <div className="w-px h-6 bg-gray-700"></div>
        <span className="text-sm text-gray-300 truncate max-w-[200px]">{schoolName || 'School Twin'}</span>
      </div>
      
      <div className="flex items-center space-x-2">
        <a
          href={`/field-dashboard.html`}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center"
        >
          <div className="icon-clipboard-check mr-2"></div> Start Inspection
        </a>
        <div className="w-px h-6 bg-gray-700 mx-2"></div>
        <button className="icon-btn">
          <div className="icon-bell text-gray-400"></div>
        </button>
      </div>
    </div>
  );
}
