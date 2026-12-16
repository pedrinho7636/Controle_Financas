// Períodos de análise: mês do calendário ou "mês de salário"
// (de um pagamento de salário até o dia anterior ao próximo).

import { somarDias, nomeMes, dataBR } from './texto.js';

export function periodosCalendario(lancamentos) {
  const meses = new Set(lancamentos.map((l) => l.data.slice(0, 7)));
  return [...meses].sort().map((ym) => {
    const [a, m] = ym.split('-').map(Number);
    const fim = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
    return { id: ym, inicio: `${ym}-01`, fim, rotulo: nomeMes(a, m) };
  });
}

export function periodosSalario(lancamentos, categoriaSalario = 'Salário') {
  const datas = [...new Set(lancamentos.filter((l) => l.categoria === categoriaSalario && l.valor > 0 && !l.repasse).map((l) => l.data))].sort();
  if (!datas.length) return periodosCalendario(lancamentos);
  // Pagamentos com menos de 10 dias de diferença contam como o mesmo salário.
  const inicios = [];
  for (const d of datas) if (!inicios.length || d > somarDias(inicios.at(-1), 10)) inicios.push(d);
  const primeira = lancamentos.reduce((m, l) => (l.data < m ? l.data : m), inicios[0]);
  const lista = [];
  if (primeira < inicios[0]) lista.push({ id: `antes-${inicios[0]}`, inicio: primeira, fim: somarDias(inicios[0], -1) });
  inicios.forEach((ini, i) => {
    const fim = i + 1 < inicios.length ? somarDias(inicios[i + 1], -1) : '9999-12-31';
    lista.push({ id: ini, inicio: ini, fim });
  });
  for (const p of lista) {
    p.rotulo = p.fim === '9999-12-31' ? `desde ${dataBR(p.inicio)}` : `${dataBR(p.inicio)} a ${dataBR(p.fim)}`;
  }
  return lista;
}

export function periodos(lancamentos, modo, categoriaSalario = 'Salário') {
  return modo === 'salario' ? periodosSalario(lancamentos, categoriaSalario) : periodosCalendario(lancamentos);
}

export function noPeriodo(lancamentos, p) {
  return lancamentos.filter((l) => l.data >= p.inicio && l.data <= p.fim);
}
