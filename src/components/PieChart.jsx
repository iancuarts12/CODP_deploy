function PieChart({ data }) {
  const colors = {
    Completed: '#30D5C8',
    Ongoing: '#FCFFA3',
    'For Archival': '#F46C3B',
    Archived: '#D80032',
  };

  const total = Object.values(data).reduce((sum, val) => sum + val, 0);

  if (total === 0) {
    return (
      <div className="flex items-center justify-center w-48 h-48">
        <p className="text-gray-500 text-center">No data available</p>
      </div>
    );
  }

  let currentAngle = 0;
  const slices = [];

  Object.entries(data).forEach(([label, value]) => {
    const sliceAngle = (value / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;

    // Convert angles to radians
    const startRad = (startAngle - 90) * (Math.PI / 180);
    const endRad = (endAngle - 90) * (Math.PI / 180);

    // Calculate points
    const x1 = 100 + 80 * Math.cos(startRad);
    const y1 = 100 + 80 * Math.sin(startRad);
    const x2 = 100 + 80 * Math.cos(endRad);
    const y2 = 100 + 80 * Math.sin(endRad);

    const largeArc = sliceAngle > 180 ? 1 : 0;

    const pathData = [
      `M 100 100`,
      `L ${x1} ${y1}`,
      `A 80 80 0 ${largeArc} 1 ${x2} ${y2}`,
      'Z',
    ].join(' ');

    slices.push({
      path: pathData,
      color: colors[label],
      label,
      value,
      percentage: ((value / total) * 100).toFixed(1),
    });

    currentAngle = endAngle;
  });

  return (
    <div className="flex flex-col items-center">
      <svg width="200" height="200" viewBox="0 0 200 200" className="drop-shadow-sm w-40 h-40 sm:w-48 sm:h-48 md:w-52 md:h-52">
        {slices.map((slice, idx) => (
          <path
            key={idx}
            d={slice.path}
            fill={slice.color}
            stroke="white"
            strokeWidth="2"
          />
        ))}
      </svg>
    </div>
  );
}

export default PieChart;
