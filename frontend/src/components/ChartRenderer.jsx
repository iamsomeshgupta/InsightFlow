import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
} from "chart.js";
import { Bar, Line, Scatter, Pie } from "react-chartjs-2";

// Register Chart.js elements
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

const ChartRenderer = ({ config }) => {
  if (!config) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "300px", color: "var(--text-muted)" }}>
        No chart configurations selected
      </div>
    );
  }

  const { type, title, xAxis, yAxis, data, groupBy } = config;
  
  if (!data || data.length === 0) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "300px", color: "var(--text-muted)" }}>
        No data available for chart: {title}
      </div>
    );
  }

  const labels = data.map((d) => String(d[xAxis]));
  
  // Standard chart colors array matching shadcn style
  const chartColors = [
    "#3b82f6", // Blue
    "#10b981", // Green
    "#f59e0b", // Yellow/Amber
    "#ef4444", // Red
    "#8b5cf6", // Purple
    "#ec4899", // Pink
    "#06b6d4", // Cyan
    "#f97316", // Orange
  ];

  // Prepare datasets
  let datasets = [];

  if (groupBy) {
    // Grouped charts: e.g. bar charts split by another column (e.g. Sales by Region grouped by Year)
    const groups = [...new Set(data.map((d) => d[groupBy]))];
    
    // For each yAxis column
    yAxis.forEach((yCol, yIdx) => {
      groups.forEach((group, gIdx) => {
        // Filter values matching this group
        const groupData = data.filter((d) => d[groupBy] === group);
        const groupValues = labels.map((label) => {
          const matched = groupData.find((d) => String(d[xAxis]) === label);
          return matched ? matched[yCol] : 0;
        });

        const colorIdx = (yIdx * groups.length + gIdx) % chartColors.length;

        datasets.push({
          label: `${yCol} (${group})`,
          data: groupValues,
          backgroundColor: chartColors[colorIdx],
          borderColor: chartColors[colorIdx],
          borderWidth: 1,
        });
      });
    });
  } else {
    // Normal charts
    yAxis.forEach((yCol, idx) => {
      const values = data.map((d) => d[yCol]);
      const colorIdx = idx % chartColors.length;

      datasets.push({
        label: yCol,
        data: values,
        backgroundColor: type === "pie" ? chartColors.slice(0, data.length) : chartColors[colorIdx],
        borderColor: type === "pie" ? chartColors.slice(0, data.length) : chartColors[colorIdx],
        borderWidth: 1,
        fill: false,
        tension: 0.1, // smooth line chart
      });
    });
  }

  const chartData = {
    labels,
    datasets,
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: {
          color: "var(--text)",
          font: {
            family: "DM Sans"
          }
        }
      },
      title: {
        display: !!title,
        text: title,
        color: "var(--text)",
        font: {
          size: 16,
          family: "DM Sans",
          weight: "bold"
        }
      },
      tooltip: {
        backgroundColor: "rgba(9, 9, 11, 0.9)",
        titleFont: { family: "DM Sans" },
        bodyFont: { family: "DM Sans" },
      }
    },
    scales: type !== "pie" ? {
      x: {
        grid: {
          color: "var(--border)",
        },
        ticks: {
          color: "var(--text-muted)",
          font: { family: "DM Sans" }
        }
      },
      y: {
        grid: {
          color: "var(--border)",
        },
        ticks: {
          color: "var(--text-muted)",
          font: { family: "DM Sans" }
        }
      }
    } : {}
  };

  return (
    <div style={{ height: "360px", width: "100%", position: "relative" }}>
      {type === "bar" && <Bar data={chartData} options={options} />}
      {type === "line" && <Line data={chartData} options={options} />}
      {type === "pie" && <Pie data={chartData} options={options} />}
      {type === "scatter" && (
        <Scatter 
          data={{
            datasets: yAxis.map((yCol, idx) => ({
              label: yCol,
              data: data.map((d) => ({ x: d[xAxis], y: d[yCol] })),
              backgroundColor: chartColors[idx % chartColors.length]
            }))
          }} 
          options={options} 
        />
      )}
    </div>
  );
};

export default ChartRenderer;
