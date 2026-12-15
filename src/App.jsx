import React, { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;
const money = value => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);
const date = value => value ? new Date(value + 'T12:00:00').toLocaleDateString('pt-BR') : '—';
const airports = [
  ['FLN','Florianópolis','Aeroporto Internacional Hercílio Luz','SC'],['NVT','Navegantes','Aeroporto Internacional de Navegantes','SC'],['JOI','Joinville','Aeroporto de Joinville','SC'],['XAP','Chapecó','Aeroporto de Chapecó','SC'],
  ['CGH','São Paulo','Aeroporto de Congonhas','SP'],['GRU','São Paulo','Aeroporto Internacional de Guarulhos','SP'],['VCP','Campinas','Aeroporto Internacional de Viracopos','SP'],['SJK','São José dos Campos','Aeroporto de São José dos Campos','SP'],
  ['GIG','Rio de Janeiro','Aeroporto Internacional do Galeão','RJ'],['SDU','Rio de Janeiro','Aeroporto Santos Dumont','RJ'],['BSB','Brasília','Aeroporto Internacional de Brasília','DF'],
  ['CWB','Curitiba','Aeroporto Internacional Afonso Pena','PR'],['LDB','Londrina','Aeroporto de Londrina','PR'],['MGA','Maringá','Aeroporto de Maringá','PR'],
  ['POA','Porto Alegre','Aeroporto Salgado Filho','RS'],['CXJ','Caxias do Sul','Aeroporto Hugo Cantergiani','RS'],['CNF','Belo Horizonte','Aeroporto Internacional de Confins','MG'],['PLU','Belo Horizonte','Aeroporto da Pampulha','MG'],
  ['UDI','Uberlândia','Aeroporto de Uberlândia','MG'],['SSA','Salvador','Aeroporto Internacional de Salvador','BA'],['BPS','Porto Seguro','Aeroporto de Porto Seguro','BA'],
  ['REC','Recife','Aeroporto Internacional do Recife','PE'],['MCZ','Maceió','Aeroporto Internacional Zumbi dos Palmares','AL'],['JPA','João Pessoa','Aeroporto Internacional de João Pessoa','PB'],
  ['NAT','Natal','Aeroporto Internacional de Natal','RN'],['FOR','Fortaleza','Aeroporto Internacional de Fortaleza','CE'],['THE','Teresina','Aeroporto de Teresina','PI'],
  ['SLZ','São Luís','Aeroporto Internacional de São Luís','MA'],['BEL','Belém','Aeroporto Internacional de Belém','PA'],['MAO','Manaus','Aeroporto Internacional Eduardo Gomes','AM'],
  ['GYN','Goiânia','Aeroporto de Goiânia','GO'],['CGB','Cuiabá','Aeroporto Internacional de Cuiabá','MT'],['CGR','Campo Grande','Aeroporto Internacional de Campo Grande','MS'],
  ['PMW','Palmas','Aeroporto de Palmas','TO'],['PVH','Porto Velho','Aeroporto Internacional de Porto Velho','RO'],['MCP','Macapá','Aeroporto Internacional de Macapá','AP'],
  ['FEN','Fernando de Noronha','Aeroporto de Fernando de Noronha','PE'],['IGU','Foz do Iguaçu','Aeroporto Internacional de Foz do Iguaçu','PR'],
  ['EZE','Buenos Aires','Aeroporto Internacional de Ezeiza','Argentina'],['AEP','Buenos Aires','Aeroparque Jorge Newbery','Argentina'],['SCL','Santiago','Aeroporto Arturo Merino Benítez','Chile'],
  ['MVD','Montevidéu','Aeroporto Internacional de Carrasco','Uruguai'],['LIS','Lisboa','Aeroporto Humberto Delgado','Portugal'],['MAD','Madri','Aeroporto Adolfo Suárez Madrid-Barajas','Espanha'],
  ['MIA','Miami','Miami International Airport','Estados Unidos'],['JFK','Nova York','John F. Kennedy International Airport','Estados Unidos'],['LHR','Londres','Heathrow Airport','Reino Unido']
];
const airportNames = Object.fromEntries(airports.map(([code, city]) => [code, city]));

function AirportPicker({ label, value, onChange }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const selected = airports.find(item => item[0] === value);
  const normalized = query.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase();
  const results = airports.filter(([code, city, airport, region]) => [code, city, airport, region].join(' ').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().includes(normalized)).slice(0, 8);
  return <div className="settings-field airport-picker"><span>{label}</span><input value={open ? query : selected ? selected[1] + ' — ' + selected[0] : value} placeholder="Digite cidade ou aeroporto" autoComplete="off" onFocus={() => { setQuery(''); setOpen(true); }} onChange={event => { setQuery(event.target.value); setOpen(true); }} onBlur={() => setOpen(false)} /><small>{selected ? selected[2] : 'Pesquise por cidade, aeroporto ou código IATA'}</small>{open && <div className="airport-options">{results.length ? results.map(([code, city, airport, region]) => <button type="button" key={code} onMouseDown={event => event.preventDefault()} onClick={() => { onChange(code); setQuery(''); setOpen(false); }}><strong>{city} <em>{code}</em></strong><span>{airport} · {region}</span></button>) : <div className="airport-no-results">Nenhum aeroporto encontrado.</div>}</div>}</div>;
}

export default function App() {
  const [monitor, setMonitor] = useState(null);
  const [checks, setChecks] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [targetDraft, setTargetDraft] = useState('500');
  const [savingTarget, setSavingTarget] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState({ origin: 'FLN', destination: 'CGH', departure_date: '', return_date: '', check_interval_hours: '6' });

  async function loadData() {
    if (!supabase) { setLoading(false); setError('Configure as variáveis do Supabase na Vercel para conectar o painel ao banco.'); return; }
    setRefreshing(true);
    const { data: monitors, error: monitorError } = await supabase.from('monitors').select('*').eq('is_active', true).order('created_at', { ascending: false }).limit(1);
    if (monitorError) { setError('Não foi possível carregar o monitor. Verifique as permissões e as políticas de acesso do Supabase.'); setLoading(false); setRefreshing(false); return; }
    const current = monitors?.[0];
    setMonitor(current || null);
    if (current) {
      setTargetDraft(String(current.target_total_brl ?? 500));
      setSettingsDraft({ origin: String(current.origin || 'FLN').trim(), destination: String(current.destination || 'CGH').trim(), departure_date: current.departure_date || '', return_date: current.return_date || '', check_interval_hours: String(current.check_interval_hours || 6) });
    }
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

  function openSettings() {
    if (!monitor) return;
    setSettingsDraft({ origin: String(monitor.origin || 'FLN').trim(), destination: String(monitor.destination || 'CGH').trim(), departure_date: monitor.departure_date || '', return_date: monitor.return_date || '', check_interval_hours: String(monitor.check_interval_hours || 6) });
    setSettingsOpen(true);
  }

  async function saveSettings(event) {
    event.preventDefault();
    const origin = settingsDraft.origin.trim().toUpperCase();
    const destination = settingsDraft.destination.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) {
      setError('Informe códigos IATA válidos e diferentes para os aeroportos.');
      return;
    }
    if (!settingsDraft.departure_date || !settingsDraft.return_date || settingsDraft.return_date < settingsDraft.departure_date) {
      setError('Confira as datas: a volta precisa ser igual ou posterior à ida.');
      return;
    }
    setSavingSettings(true);
    const { data, error: updateError } = await supabase.from('monitors').update({ origin, destination, departure_date: settingsDraft.departure_date, return_date: settingsDraft.return_date, check_interval_hours: Number(settingsDraft.check_interval_hours) }).eq('id', monitor.id).select().single();
    if (updateError) setError('Não foi possível salvar as configurações da viagem. Tente novamente.');
    else { setMonitor(data); setSettingsOpen(false); setError(''); }
    setSavingSettings(false);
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
    <section className="route-card"><div className="route-heading"><div><span className="eyebrow">SUA VIAGEM</span><h2>{airportNames[String(monitor?.origin || 'FLN').trim()] || String(monitor?.origin || 'FLN').trim()} <span>→</span> {airportNames[String(monitor?.destination || 'CGH').trim()] || String(monitor?.destination || 'CGH').trim()}</h2><p>{String(monitor?.origin || 'FLN').trim()} <span className="dot">•</span> {String(monitor?.destination || 'CGH').trim()} · {monitor?.passengers || 1} passageiro</p></div><div className="route-actions"><span className="round-trip">IDA E VOLTA</span><button className="configure-trip" onClick={openSettings}>⚙ Configurar viagem</button></div></div><div className="route-dates"><div><span>IDA</span><strong>{date(monitor?.departure_date)}</strong></div><div className="date-divider" /><div><span>VOLTA</span><strong>{date(monitor?.return_date)}</strong></div><div className="date-divider" /><div className="target-editor"><div className="target-slider-heading"><label htmlFor="target-price">META DE PREÇO</label><strong>{money(Number(targetDraft) || 0)}</strong></div><input className="target-slider" id="target-price" type="range" min="100" max="2000" step="10" value={Math.min(2000, Math.max(100, Number(targetDraft) || 500))} disabled={savingTarget || !monitor} onChange={event => setTargetDraft(event.target.value)} onPointerUp={event => saveTarget(event.currentTarget.value)} onKeyUp={event => { if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) saveTarget(event.currentTarget.value); }} /><div className="target-slider-scale"><span>R$ 100</span><span>R$ 2.000</span></div></div></div></section>
    <section className="metrics">
      <article className="metric-card"><span className="metric-label">MENOR PREÇO ENCONTRADO</span><strong className="metric-value">{loading ? '...' : lowest === null ? '—' : money(lowest)}</strong><span className="metric-foot">Desde o início do monitoramento</span></article>
      <article className="metric-card"><span className="metric-label">ÚLTIMO PREÇO CONSULTADO</span><strong className="metric-value">{loading ? '...' : latest === null ? '—' : money(latest)}</strong><span className="metric-foot">{checks.length ? 'Valor total por passageiro' : 'Aguardando primeira consulta real'}</span></article>
      <article className="metric-card target-card"><span className="metric-label">SUA META</span><strong className="metric-value">{money(target)}</strong><span className="metric-foot">{reached ? 'Meta atingida! Confira as ofertas.' : 'Vamos avisar no painel quando atingir.'}</span></article>
    </section>
    <section className="content-grid"><article className="panel chart-panel"><div className="panel-head"><div><span className="eyebrow">EVOLUÇÃO DAS TARIFAS</span><h3>Histórico de preços</h3></div><span className="period">ÚLTIMAS CONSULTAS</span></div>{chartData.length ? <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#5ee0b5" stopOpacity={0.25}/><stop offset="100%" stopColor="#5ee0b5" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#263348" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="date" stroke="#75839a" tickLine={false} axisLine={false}/><YAxis stroke="#75839a" tickLine={false} axisLine={false} tickFormatter={v => 'R$'+v}/><Tooltip formatter={v => [money(v), 'Ida e volta']} contentStyle={{background:'#111d2e',border:'1px solid #29394f',borderRadius:12}}/><Area type="monotone" dataKey="price" stroke="#5ee0b5" strokeWidth={2.5} fill="url(#priceFill)" /></AreaChart></ResponsiveContainer></div> : <div className="empty-chart"><div className="empty-icon">⌁</div><strong>Seu histórico começa aqui</strong><span>Assim que a integração de preços estiver ativa, as consultas aparecerão neste gráfico.</span></div>}</article>
      <article className="panel side-panel"><div className="panel-head"><div><span className="eyebrow">MONITORAMENTO</span><h3>Como está indo</h3></div></div><div className="progress-copy"><span>Meta de {money(target)}</span><strong>{latest === null ? '—' : reached ? 'Meta atingida' : 'Em busca'}</strong></div><div className="progress-track"><div style={{width: reached ? '100%' : '0%'}} /></div><p className="side-description">O painel registra o menor valor encontrado e destaca quando uma tarifa dentro da sua meta aparecer.</p><div className="side-separator"/><div className="frequency"><span className="frequency-icon">◷</span><div><strong>Frequência planejada</strong><span>A cada {monitor?.check_interval_hours || 6} horas</span></div><span className="frequency-state">Configurada</span></div></article></section>
    <section className="panel alerts-panel"><div className="panel-head"><div><span className="eyebrow">AVISOS</span><h3>Alertas recentes</h3></div><span className="period">SOMENTE NESTE PAINEL</span></div>{alerts.length ? <div className="alert-list">{alerts.map(alert => <div className="alert-row" key={alert.id}><span className="alert-dot">✓</span><div><strong>{alert.title || 'Meta de preço atingida'}</strong><span>{alert.message || 'Uma tarifa dentro do valor desejado foi encontrada.'}</span></div><time>{new Date(alert.created_at).toLocaleString('pt-BR')}</time></div>)}</div> : <div className="empty-alerts">Nenhum alerta por enquanto. Quando uma tarifa de até {money(target)} for encontrada, ela aparecerá aqui.</div>}</section>

    {settingsOpen && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false); }}><form className="settings-modal" onSubmit={saveSettings}><div className="settings-modal-head"><div><span className="eyebrow">PREFERÊNCIAS</span><h3>Configurar viagem</h3></div><button type="button" className="modal-close" onClick={() => setSettingsOpen(false)} aria-label="Fechar">×</button></div><div className="settings-grid"><AirportPicker label="Aeroporto de origem" value={settingsDraft.origin} onChange={origin => setSettingsDraft({...settingsDraft, origin})} /><AirportPicker label="Aeroporto de destino" value={settingsDraft.destination} onChange={destination => setSettingsDraft({...settingsDraft, destination})} /><label className="settings-field"><span>Data de ida</span><input type="date" required value={settingsDraft.departure_date} onChange={event => setSettingsDraft({...settingsDraft, departure_date: event.target.value})}/></label><label className="settings-field"><span>Data de volta</span><input type="date" required min={settingsDraft.departure_date || undefined} value={settingsDraft.return_date} onChange={event => setSettingsDraft({...settingsDraft, return_date: event.target.value})}/></label><label className="settings-field settings-frequency"><span>Frequência planejada</span><select value={settingsDraft.check_interval_hours} onChange={event => setSettingsDraft({...settingsDraft, check_interval_hours: event.target.value})}><option value="1">A cada 1 hora</option><option value="6">A cada 6 horas</option><option value="12">A cada 12 horas</option><option value="24">Uma vez por dia</option></select></label></div><div className="settings-modal-actions"><button type="button" className="cancel-settings" onClick={() => setSettingsOpen(false)}>Cancelar</button><button type="submit" className="save-settings" disabled={savingSettings}>{savingSettings ? 'Salvando…' : 'Salvar configurações'}</button></div></form></div>}
    <footer><span>rotacerta <b>·</b> Monitor de passagens</span><span>{checks.length} consultas registradas</span></footer>
  </main>;
}
