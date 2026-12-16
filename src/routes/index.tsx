import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDown, ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight,
  Clock3, Droplets, Menu, MessageCircle, ShieldCheck, Sparkles, SprayCan,
  Star, X, CarFront, Gauge, Sun, Shield,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Urban Garage | Estética Automotiva Premium" },
      { name: "description", content: "Cuidado, precisão e acabamento de alto nível para o seu veículo. Conheça a Urban Garage." },
      { property: "og:title", content: "Urban Garage | Estética Automotiva Premium" },
      { property: "og:description", content: "Seu carro merece um novo nível." },
    ],
  }),
  component: Index,
});

const WHATSAPP_NUMBER = (import.meta.env.VITE_WHATSAPP_NUMBER ?? "62994897943").replace(/\D/g, "");
const BOOKING_API_URL = "https://urban-garage-api.yurilinharespz.workers.dev";
const whatsappUrl = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

const services = [
  { number: "01", title: "Lavagem detalhada", desc: "Limpeza minuciosa de cada superfície, com técnicas e produtos específicos para preservar o acabamento.", image: "https://images.unsplash.com/photo-1607860108855-64acf2078ed9?auto=format&fit=crop&w=1000&q=85", icon: Droplets, tag: "Cuidado essencial" },
  { number: "02", title: "Polimento técnico", desc: "Correção controlada da pintura para recuperar profundidade, brilho e uniformidade dos reflexos.", image: "https://images.unsplash.com/photo-1632823471565-1ecdf5c7e9a5?auto=format&fit=crop&w=1000&q=85", icon: Sparkles, tag: "Brilho renovado" },
  { number: "03", title: "Vitrificação de pintura", desc: "Proteção de alta performance que realça o brilho e facilita a manutenção da pintura.", image: "https://images.unsplash.com/photo-1601362840469-51e4d8d58785?auto=format&fit=crop&w=1000&q=85", icon: ShieldCheck, tag: "Proteção avançada" },
  { number: "04", title: "Higienização interna", desc: "Atenção aos detalhes em bancos, carpetes, painéis e superfícies de contato do interior.", image: "https://images.unsplash.com/photo-1507136566006-cfc505b114fc?auto=format&fit=crop&w=1000&q=85", icon: SprayCan, tag: "Interior impecável" },
  { number: "05", title: "Envelopamento automotivo", desc: "Personalização visual com aplicação cuidadosa e acabamento alinhado às linhas do veículo.", image: "https://images.unsplash.com/photo-1614200187524-dc4b892acf16?auto=format&fit=crop&w=1000&q=85", icon: CarFront, tag: "Sua identidade" },
  { number: "06", title: "Restauração de faróis", desc: "Recuperação da transparência e da aparência dos faróis para renovar a frente do veículo.", image: "https://images.unsplash.com/photo-1489824904134-891ab64532f1?auto=format&fit=crop&w=1000&q=85", icon: Sun, tag: "Detalhe que transforma" },
];

const gallery = [
  { title: "Presença marcante", category: "Exterior", image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=90" },
  { title: "Reflexo impecável", category: "Polimento", image: "https://images.unsplash.com/photo-1601362840469-51e4d8d58785?auto=format&fit=crop&w=1400&q=90" },
  { title: "Precisão em cada detalhe", category: "Acabamento", image: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1400&q=90" },
  { title: "Design e personalidade", category: "Automotivo", image: "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1400&q=90" },
  { title: "Cuidado de alto nível", category: "Detalhamento", image: "https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=1400&q=90" },
];

function Index() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
    const [lightbox, setLightbox] = useState<number | null>(null);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [form, setForm] = useState({ name: "", phone: "", vehicle: "", service: "", date: "", time: "", notes: "" });
  const [availableTimes, setAvailableTimes] = useState<string[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const nodes = document.querySelectorAll(".reveal");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setBookingOpen(false); setLightbox(null); }
      if (lightbox !== null && event.key === "ArrowRight") setLightbox((v) => v === null ? null : (v + 1) % gallery.length);
      if (lightbox !== null && event.key === "ArrowLeft") setLightbox((v) => v === null ? null : (v + gallery.length - 1) % gallery.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  useEffect(() => {
    if (!bookingOpen || !form.date) {
      setAvailableTimes([]);
      setAvailabilityLoading(false);
      return;
    }

    const controller = new AbortController();
    setAvailabilityLoading(true);
    setSendError("");

    fetch(`${BOOKING_API_URL}/api/availability?date=${encodeURIComponent(form.date)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível consultar os horários disponíveis.");
        return response.json();
      })
      .then((data: { availableTimes?: string[] }) => {
        const times = Array.isArray(data.availableTimes) ? data.availableTimes : [];
        setAvailableTimes(times);
        setForm((current) => times.includes(current.time) ? current : { ...current, time: "" });
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setAvailableTimes([]);
        setForm((current) => ({ ...current, time: "" }));
        setSendError("Não foi possível consultar os horários. Tente novamente em instantes.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setAvailabilityLoading(false);
      });

    return () => controller.abort();
  }, [bookingOpen, form.date]);

  const openBooking = (service = "") => {
    setForm((current) => ({ ...current, service: service || current.service }));
    setSent(false);
    setBookingOpen(true);
  };

  const onHeroMove = (event: MouseEvent<HTMLElement>) => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${(event.clientX - rect.left) / rect.width * 100}%`);
    event.currentTarget.style.setProperty("--my", `${(event.clientY - rect.top) / rect.height * 100}%`);
  };

  const onCardMove = (event: MouseEvent<HTMLElement>) => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    event.currentTarget.style.setProperty("--rx", `${(0.5 - y) * 7}deg`);
    event.currentTarget.style.setProperty("--ry", `${(x - 0.5) * 8}deg`);
    event.currentTarget.style.setProperty("--px", `${x * 100}%`);
    event.currentTarget.style.setProperty("--py", `${y * 100}%`);
  };

  const submitBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSendError("");
    setSuccessMessage("");
    if (BOOKING_API_URL) {
      try {
        const response = await fetch(`${BOOKING_API_URL}/api/bookings`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Não foi possível registrar sua solicitação.");
        setSuccessMessage("Sua solicitação foi registrada com sucesso. Nossa equipe ainda precisa confirmar a disponibilidade da data e do horário.");
        setSent(true);
        return;
      } catch (error) {
        setSendError(error instanceof Error ? error.message : "Não foi possível enviar sua solicitação. Tente novamente.");
        return;
      }
    }
    if (!WHATSAPP_NUMBER) {
      setSendError("O sistema de agendamento ainda não foi conectado. Entre em contato diretamente com a Urban Garage.");
      return;
    }
    const message = [
      "Olá, Urban Garage! Gostaria de solicitar um agendamento.",
      `Nome: ${form.name}`, `Telefone: ${form.phone}`, `Veículo: ${form.vehicle}`,
      `Serviço: ${form.service}`, `Data desejada: ${form.date}`, `Horário preferido: ${form.time}`,
      form.notes ? `Observações: ${form.notes}` : "",
      "Entendo que o horário depende de confirmação da equipe."
    ].filter(Boolean).join("\n");
    window.open(whatsappUrl(message), "_blank", "noopener,noreferrer");
    setSuccessMessage("Seu pedido foi aberto no WhatsApp para envio. A Urban Garage ainda precisa confirmar a disponibilidade da data e do horário com você.");
    setSent(true);
  };

  const closeMenu = () => setMenuOpen(false);
  const formattedDate = useMemo(() => {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }, []);

  const activeGalleryItem = lightbox === null ? null : gallery[lightbox] ?? null;

  return (
    <main className="ug-site">
      <header className="site-header">
        <a href="#inicio" className="brand" onClick={closeMenu} aria-label="Urban Garage início">
          <span className="brand-mark"><span>U</span><i>G</i></span>
          <span className="brand-name">URBAN<span>GARAGE</span><small>AUTOMOTIVE DETAILING</small></span>
        </a>
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menu">{menuOpen ? <X /> : <Menu />}</button>
        <nav className={menuOpen ? "main-nav nav-open" : "main-nav"}>
          <a href="#inicio" onClick={closeMenu}>Início</a><a href="#servicos" onClick={closeMenu}>Serviços</a><a href="#galeria" onClick={closeMenu}>Galeria</a><a href="#sobre" onClick={closeMenu}>A Urban</a>
          <button className="nav-cta" onClick={() => { closeMenu(); openBooking(); }}>Agendar horário <ArrowUpRight size={15} /></button>
        </nav>
      </header>

      <section id="inicio" className="hero" ref={heroRef} onMouseMove={onHeroMove}>
        <div className="hero-image" />
        <div className="hero-grid" />
        <div className="hero-orb hero-orb-one" /><div className="hero-orb hero-orb-two" />
        <div className="hero-content">
          <div className="eyebrow reveal"><span className="eyebrow-line" /> O PRÓXIMO NÍVEL DO CUIDADO AUTOMOTIVO</div>
          <h1 className="reveal delay-1">SEU CARRO<br />MERECE UM <em>NOVO NÍVEL.</em></h1>
          <p className="hero-copy reveal delay-2">Excelência em estética automotiva. Cuidado, precisão e acabamento que fazem a diferença.</p>
          <div className="hero-actions reveal delay-3">
            <a className="button button-primary" href="#servicos">Conheça nossos serviços <ArrowUpRight size={17} /></a>
            <button className="button button-ghost" onClick={() => openBooking()}>Agendar horário <CalendarDays size={17} /></button>
          </div>
          <div className="hero-foot reveal delay-3"><span>01 / 03</span><span className="hero-scroll"><span /> ROLE PARA EXPLORAR <ArrowDown size={13} /></span></div>
        </div>
        <div className="hero-side-label">PRECISÃO <b>·</b> PERFORMANCE <b>·</b> PERFEIÇÃO</div>
        <div className="hero-stamp"><span>UG</span><small>DETAILING<br />STUDIO</small></div>
      </section>

      <section className="ticker" aria-label="Especialidades"><div className="ticker-track">{Array.from({ length: 2 }).map((_, i) => <div className="ticker-set" key={i}><span>DETAILING</span><i>✳</i><span>PROTECTION</span><i>✳</i><span>PERFECTION</span><i>✳</i><span>EXCLUSIVE CARE</span><i>✳</i></div>)}</div></section>

      <section id="servicos" className="section services-section">
        <div className="section-heading reveal"><div><div className="eyebrow"><span className="eyebrow-line" /> O QUE FAZEMOS</div><h2>TRATAMENTO À ALTURA<br />DA SUA <em>PAIXÃO.</em></h2></div><p>Cada veículo tem sua personalidade. Nosso trabalho é revelar o melhor dela, com técnica, cuidado e atenção a cada detalhe.</p></div>
        <div className="services-grid">
          {services.map((service, index) => {
            const Icon = service.icon;
            return <article className={`service-card reveal service-${index + 1}`} key={service.number} onMouseMove={onCardMove} onMouseLeave={(e) => { e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg"); }}>
              <div className="service-photo" style={{ backgroundImage: `url(${service.image})` }} />
              <div className="service-shade" />
              <div className="service-top"><span>{service.number} / 06</span><span className="service-icon"><Icon size={19} /></span></div>
              <div className="service-info"><span className="service-tag">{service.tag}</span><h3>{service.title}</h3><p>{service.desc}</p><button onClick={() => openBooking(service.title)} className="service-link">Solicitar este serviço <ArrowUpRight size={16} /></button></div>
            </article>;
          })}
        </div>
      </section>

      <section className="manifesto">
        <div className="manifesto-image" />
        <div className="manifesto-content reveal"><div className="eyebrow"><span className="eyebrow-line" /> O PADRÃO URBAN</div><h2>O DETALHE<br />NÃO É DETALHE.<br /><em>É TUDO.</em></h2><p>Um acabamento excepcional não acontece por acaso. É resultado de processo, conhecimento e respeito por cada veículo que passa por nossas mãos.</p><a href="#sobre" className="text-link">Conheça nossa essência <ArrowUpRight size={16} /></a></div>
        <div className="manifesto-number">02<span>/</span>06</div>
      </section>

      <section id="galeria" className="section gallery-section">
        <div className="section-heading reveal"><div><div className="eyebrow"><span className="eyebrow-line" /> NOSSO UNIVERSO</div><h2>O RESULTADO<br />FALA POR <em>NÓS.</em></h2></div><p>Uma seleção visual do universo automotivo que inspira nosso padrão de cuidado e acabamento.</p></div>
        <div className="gallery-grid">
          {gallery.map((item, index) => <button key={item.title} className={`gallery-item gallery-${index + 1} reveal`} onClick={() => setLightbox(index)} aria-label={`Ampliar imagem: ${item.title}`}>
            <img src={item.image} alt={item.title} loading="lazy" /><span className="gallery-overlay" /><span className="gallery-caption"><small>{item.category}</small><strong>{item.title}</strong></span><span className="gallery-expand"><ArrowUpRight size={20} /></span>
          </button>)}
        </div>
      </section>

      <section className="experience-band">
        <div className="experience-inner reveal"><div className="eyebrow"><span className="eyebrow-line" /> COMPROMISSO COM A EXCELÊNCIA</div><h2>SEU VEÍCULO.<br /><em>NOSSO CUIDADO.</em></h2><p>Mais do que entregar um serviço, queremos que você perceba a diferença em cada reflexo, textura e detalhe.</p><button className="button button-primary" onClick={() => openBooking()}>Quero elevar o cuidado <ArrowUpRight size={17} /></button></div>
        <div className="experience-watermark">UG</div>
      </section>

      <section id="sobre" className="section about-section">
        <div className="about-visual reveal"><img src="https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=1200&q=85" alt="Detalhamento automotivo em estúdio" loading="lazy" /><div className="about-vertical">URBAN GARAGE — DETAILING STUDIO</div><div className="about-corner"><span>UG</span><small>EST. IN<br />PRECISION</small></div></div>
        <div className="about-copy reveal"><div className="eyebrow"><span className="eyebrow-line" /> QUEM SOMOS</div><h2>MUITO MAIS QUE ESTÉTICA. <em>UMA EXPERIÊNCIA AUTOMOTIVA.</em></h2><p>A Urban Garage nasce da paixão por automóveis e da busca constante por um padrão superior de cuidado. Cada etapa é pensada para valorizar o veículo, respeitar seus materiais e entregar um acabamento que você sente no primeiro olhar.</p><div className="about-values"><div><Shield size={20} /><span><b>Cuidado responsável</b><small>Processos atentos a cada superfície.</small></span></div><div><Gauge size={20} /><span><b>Precisão técnica</b><small>Execução cuidadosa em cada etapa.</small></span></div><div><Star size={20} /><span><b>Olhar para detalhes</b><small>Acabamento como prioridade.</small></span></div></div><button className="text-link" onClick={() => openBooking()}>Agende uma avaliação <ArrowUpRight size={16} /></button></div>
      </section>

      <section className="booking-cta">
        <div className="booking-cta-glow" /><div className="booking-cta-content reveal"><div className="eyebrow"><span className="eyebrow-line" /> O SEU PRÓXIMO CAPÍTULO COMEÇA AQUI</div><h2>PRONTO PARA VER<br />SEU CARRO EM <em>OUTRO NÍVEL?</em></h2><p>Conte para a gente o que seu veículo precisa. Vamos encontrar o melhor cuidado para ele.</p><button className="button button-primary" onClick={() => openBooking()}>Solicitar agendamento <ArrowUpRight size={17} /></button></div>
      </section>

      <footer className="site-footer">
        <div className="footer-main"><a href="#inicio" className="brand footer-brand"><span className="brand-mark"><span>U</span><i>G</i></span><span className="brand-name">URBAN<span>GARAGE</span><small>AUTOMOTIVE DETAILING</small></span></a><p>Precisão em cada detalhe.<br />Excelência em cada experiência.</p><a className="footer-top" href="#inicio">VOLTAR AO TOPO <ArrowUpRight size={15} /></a></div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} URBAN GARAGE. TODOS OS DIREITOS RESERVADOS.</span><span>FEITO PARA QUEM VALORIZA CADA DETALHE.</span></div>
      </footer>

      {WHATSAPP_NUMBER && <a className="whatsapp-float" href={whatsappUrl("Olá, Urban Garage! Gostaria de conhecer os serviços e solicitar um horário.")} target="_blank" rel="noreferrer" aria-label="Falar com a Urban Garage pelo WhatsApp"><MessageCircle size={22} /><span>Fale com a gente</span></a>}

      {bookingOpen && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setBookingOpen(false); }}>
        <div className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
          <button className="modal-close" onClick={() => setBookingOpen(false)} aria-label="Fechar"><X /></button>
          {!sent ? <>
            <div className="eyebrow"><span className="eyebrow-line" /> VAMOS COMEÇAR</div><h2 id="booking-title">SOLICITE SEU <em>HORÁRIO.</em></h2><p className="modal-intro">Preencha os dados e envie sua solicitação para nossa equipe. O horário será confirmado após conferência da disponibilidade.</p>
            <form onSubmit={submitBooking} className="booking-form">
              <label>Nome completo<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Como podemos chamar você?" /></label>
              <div className="form-row"><label>Telefone<input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="(00) 00000-0000" /></label><label>Seu veículo<input required value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })} placeholder="Modelo e ano" /></label></div>
              <label>Serviço desejado<select required value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}><option value="">Selecione um serviço</option>{services.map((s) => <option key={s.number} value={s.title}>{s.title}</option>)}<option value="Avaliação / Não sei ainda">Quero uma avaliação</option></select></label>
              <div className="form-row"><label>Data desejada<input required type="date" min={formattedDate} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label><label>Horário preferido<select required value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })}><option value="">{!form.date ? "Selecione uma data primeiro" : availabilityLoading ? "Consultando horários…" : availableTimes.length ? "Escolha um horário" : "Sem horários disponíveis"}</option>{availableTimes.map((t) => <option key={t}>{t}</option>)}</select></label></div>
              <label>Observações <span className="optional">(opcional)</span><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Conte algo importante sobre o veículo..." /></label>
              <p className="booking-disclaimer"><Clock3 size={14} /> A data e o horário são preferências, não uma reserva confirmada. Nossa equipe verificará a disponibilidade.</p>
              {sendError && <p className="booking-disclaimer" role="alert">{sendError}</p>}
              <button className="button button-primary form-submit" type="submit">Enviar solicitação <ArrowUpRight size={17} /></button>
            </form>
          </> : <div className="booking-success"><div className="success-icon"><Check size={30} /></div><div className="eyebrow">SOLICITAÇÃO RECEBIDA</div><h2>QUASE <em>LÁ.</em></h2><p>{successMessage}</p><button className="button button-ghost" onClick={() => { setBookingOpen(false); setSent(false); }}>Fechar <Check size={17} /></button></div>}
        </div>
      </div>}

      {lightbox !== null && activeGalleryItem && <div className="lightbox" onMouseDown={(e) => { if (e.target === e.currentTarget) setLightbox(null); }}>
        <button className="lightbox-close" onClick={() => setLightbox(null)} aria-label="Fechar galeria"><X /></button><button className="lightbox-arrow lightbox-prev" onClick={() => setLightbox((current) => current === null ? 0 : (current + gallery.length - 1) % gallery.length)} aria-label="Imagem anterior"><ChevronLeft /></button>
        <img src={activeGalleryItem.image} alt={activeGalleryItem.title} /><div className="lightbox-caption"><small>{activeGalleryItem.category}</small><strong>{activeGalleryItem.title}</strong></div>
        <button className="lightbox-arrow lightbox-next" onClick={() => setLightbox((current) => current === null ? 0 : (current + 1) % gallery.length)} aria-label="Próxima imagem"><ChevronRight /></button>
      </div>}
    </main>
  );
}
