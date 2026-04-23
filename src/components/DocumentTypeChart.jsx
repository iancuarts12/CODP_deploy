import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

function DocumentTypeChart({ documents }) {
  // Count documents by type
  const typeCounts = {};
  documents.forEach(doc => {
    const type = doc.docType ? doc.docType.charAt(0).toUpperCase() + doc.docType.slice(1) : 'Other';
    typeCounts[type] = (typeCounts[type] || 0) + 1;
  });

  const chartData = {
    labels: Object.keys(typeCounts),
    datasets: [
      {
        label: 'Count',
        data: Object.values(typeCounts),
        backgroundColor: '#2B2D42',
        borderColor: '#2B2D42',
        borderWidth: 1,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: true,
    indexAxis: 'y',
    layout: {
      padding: {
        left: 0,
        right: 10,
        top: 5,
        bottom: 5
      }
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: function (context) {
            return 'Count: ' + context.parsed.x;
          },
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: {
          stepSize: 1,
        },
      },
      y: {
        ticks: {
          autoSkip: false,
          font: {
            size: 11
          }
        }
      }
    },
  };

  return <Bar data={chartData} options={options} />;
}

export default DocumentTypeChart;
