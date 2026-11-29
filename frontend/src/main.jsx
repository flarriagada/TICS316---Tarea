import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/dm-sans/wght.css';
import './style.css';
import headphones from './audifonos.webp';

function Brand() {
  return (
    <a href="/" className="brand" aria-label="Onda, inicio">
      <span className="wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      onda
    </a>
  );
}

function Icon({ name }) {
  const paths = {
    bag: <><path d="M4.5 7.5h15l1 13h-17l1-13Z" /><path d="M8.5 9V6a3.5 3.5 0 0 1 7 0v3" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>,
    lab: <><path d="M9 3h6m-5 0v6L4 18a2 2 0 0 0 1.7 3h12.6a2 2 0 0 0 1.7-3l-6-9V3M7 15h10" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

async function request(path, options) {
  let response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('No se pudo conectar con la aplicación. Vuelve a intentarlo.');
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'No se pudo completar la solicitud.');
  }
  return body;
}

function Product() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // El navegador puede restaurar la página al volver con el botón Atrás.
  useEffect(() => {
    const ready = () => setBusy(false);
    window.addEventListener('pageshow', ready);
    return () => window.removeEventListener('pageshow', ready);
  }, []);

  async function buy() {
    setError('');
    setBusy(true);
    try {
      const { checkout_url } = await request('/api/preferencias', { method: 'POST' });
      window.location.assign(checkout_url);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="product layout">
      <figure className="photo">
        <img src={headphones} width="1254" height="1254" alt="Audífonos de diadema con almohadillas y acabado mate en verde oliva" />
        <figcaption><span className="swatch" />Verde oliva</figcaption>
      </figure>
      <section className="details" aria-labelledby="product-title">
        <p className="eyebrow">Audio personal</p>
        <h1 id="product-title">Audífonos<br />inalámbricos</h1>
        <p className="description">Almohadillas suaves, diseño envolvente y libertad de movimiento para escuchar tu música sin cables.</p>
        <div className="purchase">
          <p className="price">$15.000 <span>CLP</span></p>
          <button type="button" className="primary" disabled={busy} onClick={buy}>
            <Icon name="bag" />{busy ? 'Abriendo checkout…' : 'Comprar'}
          </button>
          {error && <p className="error" role="alert">{error}</p>}
          <p className="provider"><Icon name="lock" />Checkout Pro de Mercado Pago</p>
        </div>
      </section>
    </main>
  );
}

const approved = ['Pago aprobado', 'Mercado Pago aprobó tu compra de prueba.'];
const rejected = ['Pago rechazado', 'Mercado Pago rechazó el pago de prueba. Puedes volver al producto para intentarlo de nuevo.'];
const pending = ['Pago pendiente', 'Mercado Pago está procesando el pago. Recarga esta página para consultar su estado.'];
const results = {
  approved, rejected, pending, in_process: pending, authorized: pending, in_mediation: pending,
  cancelled: ['Pago cancelado', 'La operación de prueba fue cancelada.'],
  refunded: ['Pago devuelto', 'Mercado Pago informó la devolución del pago.'],
  charged_back: ['Pago con contracargo', 'Mercado Pago registró un contracargo para este pago.'],
};

function Result() {
  const [message, setMessage] = useState(['Consultando pago…', 'Estamos verificando la operación con Mercado Pago.']);
  const [operation, setOperation] = useState('');

  useEffect(() => {
    document.title = 'Resultado del pago · Onda';
    const params = new URLSearchParams(window.location.search);
    const id = [params.get('payment_id'), params.get('collection_id')].find(value => /^\d+$/.test(value));
    const reference = params.get('external_reference');
    if (!id || !reference || reference === 'null') {
      setMessage(['Pago sin confirmar', 'El checkout no entregó los datos necesarios para consultar la operación.']);
      return;
    }
    request(`/api/pagos/${id}?referencia=${encodeURIComponent(reference)}`)
      .then(payment => {
        setOperation(payment.id);
        setMessage(results[payment.status] ?? ['Estado sin confirmar', 'El pago aún no tiene un resultado reconocido.']);
      })
      .catch(err => setMessage(['Pago sin confirmar', err.message]));
  }, []);

  return (
    <main className="result layout">
      <section aria-live="polite">
        <p className="eyebrow">Resultado del checkout</p>
        <h1>{message[0]}</h1>
        <p className="description">{message[1]}</p>
        {operation && <p className="operation">N.º de operación · {operation}</p>}
        <a className="primary" href="/">Volver al producto</a>
      </section>
    </main>
  );
}

function App() {
  return (
    <>
      <header><div className="layout bar"><Brand /><span className="test-mode"><span />Entorno de prueba</span></div></header>
      {window.location.pathname.startsWith('/resultado/') ? <Result /> : <Product />}
      <footer><div className="layout bar"><span className="footer-brand">onda<span> / </span>Audio personal</span><span className="activity"><Icon name="lab" />Actividad universitaria</span></div></footer>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
