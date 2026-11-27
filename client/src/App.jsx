import { useState } from "react";
import "./App.css";

function App() {
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [message, setMessage] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    setMessage("Interface pronta. A integração com o gateway será conectada na próxima etapa.");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#">
          <span className="brand-icon">P</span>
          <span>payflow<span className="brand-dot">.</span></span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="navigation">
          <a className="nav-item active" href="#overview">
            <span>◫</span> Visão geral
          </a>
          <a className="nav-item" href="#new-payment">
            <span>＋</span> Nova cobrança
          </a>
          <a className="nav-item" href="#transactions">
            <span>↗</span> Transações
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="environment">
            <span className="status-dot" />
            <div>
              <strong>Ambiente sandbox</strong>
              <small>Modo de testes</small>
            </div>
          </div>
          <div className="profile">
            <div className="avatar">P</div>
            <div>
              <strong>PayFlow Demo</strong>
              <small>Conta de demonstração</small>
            </div>
            <span className="profile-menu">···</span>
          </div>
        </div>
      </aside>

      <section className="main-content" id="overview">
        <header className="topbar">
          <div className="breadcrumb">Workspace <span>/</span> Visão geral</div>
          <div className="topbar-right">
            <span className="sandbox-pill"><span /> SANDBOX</span>
            <button className="help-button" type="button" aria-label="Ajuda">?</button>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome">
            <div>
              <p className="eyebrow">PAINEL DE CONTROLE</p>
              <h1>Olá! Vamos movimentar? <span></span></h1>
              <p className="subtitle">Gerencie cobranças e acompanhe seus pagamentos em um só lugar.</p>
            </div>
            <div className="date-label">AMBIENTE DE TESTES</div>
          </section>

          <section className="metrics-grid" aria-label="Resumo da conta">
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Volume processado</span>
                <span className="metric-icon purple">↗</span>
              </div>
              <div className="metric-value">R$ 0,00</div>
              <div className="metric-foot">Nenhum pagamento processado</div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Pagamentos aprovados</span>
                <span className="metric-icon green">✓</span>
              </div>
              <div className="metric-value">0</div>
              <div className="metric-foot">Aguardando primeira transação</div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Pagamentos pendentes</span>
                <span className="metric-icon amber">◷</span>
              </div>
              <div className="metric-value">0</div>
              <div className="metric-foot">Nenhuma cobrança pendente</div>
            </article>
          </section>

          <section className="content-grid">
            <article className="panel payment-panel" id="new-payment">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">COMECE POR AQUI</p>
                  <h2>Criar nova cobrança</h2>
                  <p className="panel-description">Preencha os dados para iniciar um pagamento.</p>
                </div>
                <span className="heading-icon">＋</span>
              </div>

              <form onSubmit={handleSubmit}>
                <label htmlFor="amount">Valor da cobrança</label>
                <div className="amount-input">
                  <span>R$</span>
                  <input
                    id="amount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="0,00"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    required
                  />
                </div>

                <label htmlFor="description">Descrição</label>
                <input
                  className="text-input"
                  id="description"
                  type="text"
                  placeholder="Ex.: Pedido #1024"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  required
                />

                <div className="form-row">
                  <div>
                    <label htmlFor="customerName">Nome do cliente</label>
                    <input
                      className="text-input"
                      id="customerName"
                      type="text"
                      placeholder="Nome completo"
                      value={customerName}
                      onChange={(event) => setCustomerName(event.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="customerEmail">E-mail</label>
                    <input
                      className="text-input"
                      id="customerEmail"
                      type="email"
                      placeholder="cliente@email.com"
                      value={customerEmail}
                      onChange={(event) => setCustomerEmail(event.target.value)}
                      required
                    />
                  </div>
                </div>

                <label>Forma de pagamento</label>
                <div className="payment-methods">
                  <button
                    type="button"
                    className={paymentMethod === "PIX" ? "method-option selected" : "method-option"}
                    onClick={() => setPaymentMethod("PIX")}
                  >
                    <span className="method-symbol">◇</span>
                    <span><strong>PIX</strong><small>Instantâneo</small></span>
                    <span className="radio-mark" />
                  </button>
                  <button
                    type="button"
                    className={paymentMethod === "CREDIT_CARD" ? "method-option selected" : "method-option"}
                    onClick={() => setPaymentMethod("CREDIT_CARD")}
                  >
                    <span className="method-symbol">▤</span>
                    <span><strong>Cartão</strong><small>Crédito</small></span>
                    <span className="radio-mark" />
                  </button>
                </div>

                <button className="submit-button" type="submit">
                  Continuar <span>→</span>
                </button>
                {message && <p className="form-message" role="status">{message}</p>}
                <p className="secure-note"><span>♢</span> Nenhuma transação real será realizada neste ambiente.</p>
              </form>
            </article>

            <div className="right-column">
              <article className="gateway-card">
                <div className="gateway-top">
                  <div>
                    <p className="eyebrow">INTEGRAÇÃO</p>
                    <h2>Gateway de pagamento</h2>
                  </div>
                  <span className="gateway-symbol">⌘</span>
                </div>
                <p className="gateway-copy">Conecte sua aplicação a um provedor de pagamentos em ambiente seguro de testes.</p>
                <div className="gateway-status">
                  <span className="status-dot muted" />
                  <span>Integração em configuração</span>
                </div>
                <div className="gateway-footer">CREDENCIAIS PROTEGIDAS NO BACKEND</div>
              </article>

              <article className="activity-card" id="transactions">
                <div className="activity-heading">
                  <div>
                    <p className="eyebrow">ACOMPANHAMENTO</p>
                    <h2>Atividade recente</h2>
                  </div>
                  <span className="activity-icon">↗</span>
                </div>
                <div className="empty-state">
                  <div className="empty-icon">⌁</div>
                  <strong>Nenhuma transação ainda</strong>
                  <p>Quando você criar uma cobrança, as movimentações aparecerão aqui.</p>
                </div>
              </article>
            </div>
          </section>

          <footer className="footer">
            <span>PayFlow <span className="footer-dot">·</span> Plataforma demonstrativa</span>
            <span>Desenvolvido para ambiente sandbox</span>
          </footer>
        </div>
      </section>
    </main>
  );
}

export default App;
