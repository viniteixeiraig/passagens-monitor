import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
const date = value => value ? new Date(value + 'T12:00:00').toLocaleDateString('pt-BR') : '—';

export default function App() {
  const [monitor, setMonitor] = useState(null);
  const [checks, setChecks] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [targetDraft, setTargetDraft] = useState('500');
  const [savingTarget, setSavingTarget] = useState(false);

  async function loadData() {
    if (!supabase) { setLoading(false); setError('Configure as variáveis do Supabase na Vercel para conectar o painel ao banco.'); return; }
    setRefreshing(true);
    const { data: monitors, error: monitorError } = await supabase.from('monitors').select('*').eq('is_active', true).order('created_at', { ascending: false }).limit(1);
    if (monitorError) { setError('Não foi possível carregar o monitor. Verifique as permissões e as políticas de acesso do Supabase.'); setLoading(false); setRefreshing(false); return; }
    const current = monitors?.[0];
    setMonitor(current || null);
    if (current) setTargetDraft(String(current.target_total_brl ?? 500));
    if (current) {
      const [history, events] = await Promise.all([
        supabase.from('price_checks').select('*').eq('monitor_id', current.id).order('checked_at', { ascending: true }).limit(90),
        supabase.from('alert_events').select('*').eq('monitor_id', current.id).order('created_at', { ascending: false }).limit(8)
      ]);
      if (history.error || events.error) setError('O monitor foi localizado, mas o histórico ou os alertas ainda não estão acessíveis.');
      else { setChecks(history.data || []); setAlerts(events.data || []); setError(''); }
    }
    setLoading(false); setRefreshing(false);
  }

  useEffect(() => { loadData(); }, []);

  async function saveTarget(selectedValue = targetDraft) {
    const value = Number(String(selectedValue).replace(',', '.'));
    if (!monitor || !Number.isFinite(value) || value <= 0) {
      setError('Informe uma meta maior que zero.');
      return;
    }
    setSavingTarget(true);
    const { data, error: updateError } = await supabase
      .from('monitors')
      .update({ target_total_brl: value })
      .eq('id', monitor.id)
      .select()
      .single();
    if (updateError) setError('Não foi possível salvar a meta. Tente novamente.');
    else {
      setMonitor(data);
      setTargetDraft(String(data.target_total_brl));
      setError('');
    }
    setSavingTarget(false);
  }
  const prices = checks.map(item => Number(item.total_price_brl)).filter(Number.isFinite);
  const lowest = prices.length ? Math.min(...prices) : null;
  const latest = checks.length ? Number(checks[checks.length - 1].total_price_brl) : null;
  const chartData = useMemo(() => checks.map(item => ({ date: new Date(item.checked_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), price: Number(item.total_price_brl) })), [checks]);
  const target = Number(monitor?.target_total_brl || 500);
  const reached = latest !== null && latest <= target;

  return <main className="shell">
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">✈</span><span>rota<span className="brand-light">certa</span></span></a><div className="top-actions"><span className="status"><i /> Monitor configurado</span><button className="refresh" onClick={loadData} disabled={refreshing}>↻ <span>Atualizar</span></button></div></header>
    <section className="intro"><div><div className="eyebrow">SEU RADAR DE PASSAGENS</div><h1>Encontre o momento<br className="mobile-break"/> certo para voar.</h1><p>Acompanhamento de preço da sua viagem, sem precisar pesquisar todo dia.</p></div><div className="plane-art" aria-hidden="true">✈</div></section>
    {error && <div className="notice">{error}</div>}
    <section className="route-card"><div className="route-heading"><div><span className="eyebrow">SUA VIAGEM</span><h2>Florianópolis <span>→</span> São Paulo</h2><p>FLN <span className="dot">•</span> CGH · {monitor?.passengers || 1} passageiro</p></div><span className="round-trip">IDA E VOLTA</span></div><div className="route-dates"><div><span>IDA</span><strong>{date(monitor?.departure_date)}</strong></div><div className="date-divider" /><div><span>VOLTA</span><strong>{date(monitor?.return_date)}</strong></div><div className="date-divider" /><div className="target-editor"><div className="target-slider-heading"><label htmlFor="target-price">META DE PREÇO</label><strong>{money(Number(targetDraft) || 0)}</strong></div><input className="target-slider" id="target-price" type="range" min="100" max="2000" step="10" value={Math.min(2000, Math.max(100, Number(targetDraft) || 500))} disabled={savingTarget || !monitor} onChange={event => setTargetDraft(event.target.value)} onPointerUp={event => saveTarget(event.currentTarget.value)} onKeyUp={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) saveTarget(event.currentTarget.value); }} onBlur={event => { if (monitor && Number(event.currentTarget.value) !== Number(monitor.target_total_brl)) saveTarget(event.currentTarget.value); }} /><div className="target-slider-scale"><span>R$ 100</span><span>R$ 2.000</span></div><span className="target-save-state">{savingTarget ? 'Salvando meta…' : 'Ajuste e solte para salvar'}</span></div></div></section>
    <section className="metrics">
      <article className="metric-card"><span className="metric-label">MENOR PREÇO ENCONTRADO</span><strong className="metric-value">{loading ? '...' : lowest === null ? '—' : money(lowest)}</strong><span className="metric-foot">Desde o início do monitoramento</span></article>
      <article className="metric-card"><span className="metric-label">ÚLTIMO PREÇO CONSULTADO</span><strong className="metric-value">{loading ? '...' : latest === null ? '—' : money(latest)}</strong><span className="metric-foot">{checks.length ? 'Valor total por passageiro' : 'Aguardando primeira consulta real'}</span></article>
      <article className="metric-card target-card"><span className="metric-label">SUA META</span><strong className="metric-value">{money(target)}</strong><span className="metric-foot">{reached ? 'Meta atingida! Confira as ofertas.' : 'Vamos avisar no painel quando atingir.'}</span></article>
    </section>
    <section className="content-grid"><article className="panel chart-panel"><div className="panel-head"><div><span className="eyebrow">EVOLUÇÃO DAS TARIFAS</span><h3>Histórico de preços</h3></div><span className="period">ÚLTIMAS CONSULTAS</span></div>{chartData.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5ee0b5" stopOpacity={0.25}/><stop offset="100%" stopColor="#5ee0b5" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#263348" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="date" stroke="#75839a" tickLine={false} axisLine={false}/><YAxis stroke="#75839a" tickLine={false} axisLine={false} tickFormatter={v => 'R$'+v}/><Tooltip formatter={v => [money(v), 'Ida e volta']} contentStyle={{background:'#111d2e',border:'1px solid #29394f',borderRadius:12}}/><Area type="monotone" dataKey="price" stroke="#5ee0b5" strokeWidth={2.5} fill="url(#priceFill)" /></AreaChart></ResponsiveContainer></div> : <div className="empty-chart"><div className="empty-icon">⌁</div><strong>Seu histórico começa aqui</strong><span>Assim que a integração de preços estiver ativa, as consultas aparecerão neste gráfico.</span></div>}</article>
      <article className="panel side-panel"><div className="panel-head"><div><span className="eyebrow">MONITORAMENTO</span><h3>Como está indo</h3></div></div><div className="progress-copy"><span>Meta de {money(target)}</span><strong>{latest === null ? '—' : reached ? 'Meta atingida' : 'Em busca'}</strong></div><div className="progress-track"><div style={{width: reached ? '100%' : '0%'}} /></div><p className="side-description">O painel registra o menor valor encontrado e destaca quando uma tarifa dentro da sua meta aparecer.</p><div className="side-separator"/><div className="frequency"><span className="frequency-icon">◷</span><div><strong>Frequência planejada</strong><span>A cada 6 horas</span></div><span className="frequency-state">Configurada</span></div></article></section>
    <section className="panel alerts-panel"><div className="panel-head"><div><span className="eyebrow">AVISOS</span><h3>Alertas recentes</h3></div><span className="period">SOMENTE NESTE PAINEL</span></div>{alerts.length ? <div className="alert-list">{alerts.map(alert => <div className="alert-row" key={alert.id}><span className="alert-dot">✓</span><div><strong>{alert.title || 'Meta de preço atingida'}</strong><span>{alert.message || 'Uma tarifa dentro do valor desejado foi encontrada.'}</span></div><time>{new Date(alert.created_at).toLocaleString('pt-BR')}</time></div>)}</div> : <div className="empty-alerts">Nenhum alerta por enquanto. Quando uma tarifa de até {money(target)} for encontrada, ela aparecerá aqui.</div>}</section>
    <footer><span>rotacerta <b>·</b> Monitor de passagens</span><span>{checks.length} consultas registradas</span></footer>
  </main>;
}
