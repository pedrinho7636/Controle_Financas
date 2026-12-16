// Gráfico de barras por categoria (Chart.js entra no build; nada vem da internet).

import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend } from 'chart.js';
import { moeda } from '../texto.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);
let atual = null;

export function desenharGraficoCategorias(canvas, porCategoria, media, meses = 3, rotulo = (n) => n) {
  if (!canvas) return;
  atual?.destroy();
  const css = getComputedStyle(document.documentElement);
  const cor = (v) => css.getPropertyValue(v).trim();
  const nomes = [...new Set([...porCategoria.keys(), ...media.keys()])]
    .sort((a, b) => (porCategoria.get(b) || 0) - (porCategoria.get(a) || 0));
  canvas.parentElement.style.height = Math.max(200, nomes.length * 56 + 60) + 'px';
  atual = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: nomes.map(rotulo),
      datasets: [
        { label: 'Este período', data: nomes.map((n) => porCategoria.get(n) || 0), backgroundColor: cor('--acento'), borderRadius: 6 },
        { label: `Média ${meses} anteriores`, data: nomes.map((n) => Math.round((media.get(n) || 0) * 100) / 100), backgroundColor: cor('--linha'), borderRadius: 6 },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { labels: { color: cor('--suave'), font: { size: 14 } } },
        tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${moeda(c.parsed.x)}` } },
      },
      scales: {
        x: { ticks: { color: cor('--suave'), callback: (v) => 'R$ ' + v }, grid: { color: cor('--linha') } },
        y: { ticks: { color: cor('--texto'), font: { size: 15 } }, grid: { display: false } },
      },
    },
  });
}
