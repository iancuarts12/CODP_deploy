import { Pie } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

function DocumentStatusChart({ data }) {
  const chartData = {
    labels: ['Completed', 'Ongoing', 'For Archival', 'Archived'],
    datasets: [
      {
        data: [data.Completed, data.Ongoing, data['For Archival'], data.Archived],
        backgroundColor: ['#30D5C8', '#FCFFA3', '#F46C3B', '#D80032'],
        borderColor: ['#30D5C8', '#FCFFA3', '#F46C3B', '#D80032'],
        borderWidth: 2,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: function (context) {
            return context.label + ': ' + context.parsed;
          },
        },
      },
    },
  };

  return <Pie data={chartData} options={options} />;
}

export default DocumentStatusChart;
