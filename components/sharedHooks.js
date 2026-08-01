/* Shared hooks for KEDIS immersive dashboard metrics and activity feed.
 * Used by both the full panels and the mobile drawer inline versions. */
const { useMemo } = React;

function useSchoolMetrics(schools = []) {
  return useMemo(() => {
    const total = schools.length;
    const students = schools.reduce((a, s) => a + Number(s.capacity?.students || 0), 0);
    const teachers = schools.reduce((a, s) => a + Number(s.capacity?.teachers || 0), 0);
    const ratio = teachers > 0 ? (students / teachers).toFixed(1) : '—';
    const good = schools.filter(s => s.health === 'good').length;
    const warning = schools.filter(s => s.health === 'warning').length;
    const critical = schools.filter(s => s.health === 'critical').length;
    const avgScore = schools.length > 0
      ? Math.round(schools.reduce((a, s) => a + Number(s.score || 0), 0) / schools.length)
      : 0;
    return { total, students, teachers, ratio, good, warning, critical, avgScore };
  }, [schools]);
}

// Linear O(n) top-N selector — avoids full O(n log n) array sort
function topN(arr, n, getKey) {
  const top = [];
  for (let i = 0; i < arr.length; i++) {
    const val = getKey(arr[i]);
    if (top.length < n) {
      top.push(arr[i]);
      top.sort((a, b) => getKey(b) - getKey(a));
    } else if (val > getKey(top[n - 1])) {
      top[n - 1] = arr[i];
      top.sort((a, b) => getKey(b) - getKey(a));
    }
  }
  return top;
}

function useActivityFeed(schools = []) {
  return useMemo(() => {
    const items = [];

    const critical = schools.filter(s => s.health === 'critical');
    critical.slice(0, 8).forEach(s => {
      items.push({
        id: `critical-${s.id}`, type: 'critical',
        title: s.name, message: `Health critical — score ${s.score}%`,
        constituency: s.constituency, time: 'Active', schoolId: s.id,
      });
    });

    const warnings = schools.filter(s => s.health === 'warning');
    warnings.slice(0, 5).forEach(s => {
      items.push({
        id: `warning-${s.id}`, type: 'warning',
        title: s.name, message: `Needs attention — score ${s.score}%`,
        constituency: s.constituency, time: 'Active', schoolId: s.id,
      });
    });

    const highRatio = topN(schools.filter(s => Number(s.capacity?.ratio) > 35), 3, s => Number(s.capacity?.ratio));
    highRatio.forEach(s => {
      items.push({
        id: `ratio-${s.id}`, type: 'info',
        title: s.name, message: `Student-teacher ratio ${s.capacity?.ratio}:1`,
        constituency: s.constituency, time: 'Monitor', schoolId: s.id,
      });
    });

    const topPerformers = topN(schools, 3, s => Number(s.score || 0));
    topPerformers.forEach(s => {
      items.push({
        id: `top-${s.id}`, type: 'success',
        title: s.name, message: `Top performer — score ${s.score}%`,
        constituency: s.constituency, time: 'Exemplary', schoolId: s.id,
      });
    });

    return items;
  }, [schools]);
}

window.useSchoolMetrics = useSchoolMetrics;
window.useActivityFeed = useActivityFeed;
