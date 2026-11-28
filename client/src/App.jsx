import { useEffect, useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

function formatCurrency(value) {
  return Number(value || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatDate(value) {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function App() {
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [pixResult, setPixResult] = useState(null);
  const [checkoutUrl, setCheckoutUrl] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState("");
  const [gatewayStatus, setGatewayStatus] = useState("muted");
  const [gatewayMessage, setGatewayMessage] = useState(
    "Verificando conexão com o Asaas Sandbox..."
  );
  const [deletingId, setDeletingId] = useState(null);
  const [clearingPayments, setClearingPayments] = useState(false);

  async function loadPayments() {
    try {
      const response = await fetch(`${API_URL}/api/payments`);

      if (!response.ok) {
        throw new Error("Não foi possível carregar as cobranças.");
      }

      const data = await response.json();
      setPayments(data.payments || []);
      setApiError("");
    } catch {
      setApiError(
        "Não foi possível conectar ao servidor. Verifique se o backend está iniciado."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadGatewayStatus() {
    try {
      const response = await fetch(`${API_URL}/api/gateway/status`);
      const data = await response.json();

      if (!response.ok || !data.connected) {
        throw new Error(data.message || "Gateway indisponível");
      }

      setGatewayStatus("connected");
      setGatewayMessage("Asaas Sandbox conectado");
    } catch {
      setGatewayStatus("unavailable");
      setGatewayMessage("Não foi possível conectar ao Asaas Sandbox.");
    }
  }

  useEffect(() => {
    Promise.resolve().then(() => {
      loadPayments();
      loadGatewayStatus();
    });
  }, []);

  async function handleDeletePayment(payment) {
    const confirmed = window.confirm(
      `Excluir a transação de ${payment.customer_name}?\n\nIsso remove apenas o registro do histórico do PayFlow. A cobrança no Asaas Sandbox não será cancelada.`
    );

    if (!confirmed) return;

    setDeletingId(payment.id);
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/api/payments/${payment.id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Não foi possível excluir a transação.");
      }

      setMessage("Transação removida do histórico do PayFlow.");
      setMessageType("success");
      await loadPayments();
    } catch (error) {
      setMessage(error.message || "Não foi possível excluir a transação.");
      setMessageType("error");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleClearPayments() {
    if (payments.length === 0 || clearingPayments) return;

    const confirmed = window.confirm(
      "Deseja excluir todo o histórico de transações?\n\nIsso remove os registros do Supabase, mas NÃO cancela as cobranças no Asaas Sandbox."
    );

    if (!confirmed) return;

    setClearingPayments(true);
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/api/payments`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Não foi possível limpar o histórico.");
      }

      setMessage(
        `Histórico limpo. ${data.deletedCount} registro(s) removido(s).`
      );
      setMessageType("success");
      await loadPayments();
    } catch (error) {
      setMessage(error.message || "Não foi possível limpar o histórico.");
      setMessageType("error");
    } finally {
      setClearingPayments(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");
    setPixResult(null);

    const paymentData = {
      customer_name: customerName,
      customer_email: customerEmail,
      cpf,
      description,
      amount: Number(amount),
      method: paymentMethod === "CREDIT_CARD" ? "CARD" : "PIX",
    };

    try {
      const response = await fetch(`${API_URL}/api/payments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(paymentData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Não foi possível criar a cobrança."
        );
      }

      if (paymentMethod === "CREDIT_CARD") {
        setMessage("Checkout de cartão criado! Abra a página segura do Asaas para concluir o pagamento.");
        setCheckoutUrl(data.checkoutUrl || "");
        setPixResult(null);
      } else {
        setMessage("Cobrança PIX criada com sucesso no Asaas Sandbox!");
        setPixResult(data.pix || null);
      }
      setMessageType("success");

      setAmount("");
      setDescription("");
      setCustomerName("");
      setCustomerEmail("");
      setCpf("");
      setPaymentMethod("PIX");

      await loadPayments();
    } catch (error) {
      setPixResult(null);
      setMessage(
        error.message || "Ocorreu um erro ao criar a cobrança."
      );
      setMessageType("error");
    } finally {
      setSubmitting(false);
    }
  }

  const approvedPayments = payments.filter(
    (payment) => payment.status === "approved"
  );

  const pendingPayments = payments.filter(
    (payment) => payment.status === "pending"
  );

  const processedVolume = approvedPayments.reduce(
    (total, payment) => total + Number(payment.amount),
    0
  );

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

          {apiError && (
            <div className="api-error" role="alert">{apiError}</div>
          )}

          <section className="metrics-grid" aria-label="Resumo da conta">
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Volume processado</span>
                <span className="metric-icon purple">↗</span>
              </div>
              <div className="metric-value">{formatCurrency(processedVolume)}</div>
              <div className="metric-foot">Total de pagamentos aprovados</div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Pagamentos aprovados</span>
                <span className="metric-icon green">✓</span>
              </div>
              <div className="metric-value">{approvedPayments.length}</div>
              <div className="metric-foot">Transações confirmadas</div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Pagamentos pendentes</span>
                <span className="metric-icon amber">◷</span>
              </div>
              <div className="metric-value">{pendingPayments.length}</div>
              <div className="metric-foot">Aguardando processamento</div>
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

                <label htmlFor="cpf">CPF fictício</label>
                <input
                  className="text-input"
                  id="cpf"
                  type="text"
                  inputMode="numeric"
                  placeholder="Somente 11 números"
                  maxLength={11}
                  value={cpf}
                  onChange={(event) => setCpf(event.target.value.replace(/\D/g, "").slice(0, 11))}
                  pattern="[0-9]{11}"
                  title="Informe 11 números de um CPF fictício."
                  required
                />
                <p className="field-help">
                  Utilize um CPF fictício para fins de teste. Não informe seu CPF real.
                </p>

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
                    <span><strong>Cartão</strong><small>Checkout seguro</small></span>
                    <span className="radio-mark" />
                  </button>
                </div>

                <button className="submit-button" type="submit" disabled={submitting}>
                  {submitting ? "Salvando..." : "Criar cobrança"}
                  {!submitting && <span>→</span>}
                </button>

                {message && (
                  <p className={`form-message ${messageType}`} role="status">
                    {message}
                  </p>
                )}

                {checkoutUrl && (
                  <div className="checkout-result">
                    <h3>Pagamento com cartão</h3>
                    <p>Seu checkout seguro foi criado. Os dados do cartão serão informados diretamente no ambiente do Asaas.</p>
                    <a
                      className="checkout-link"
                      href={checkoutUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir checkout seguro <span>↗</span>
                    </a>
                    <small>O pagamento ficará pendente até a confirmação enviada pelo Asaas.</small>
                  </div>
                )}

                {pixResult && (
                  <div className="pix-result">
                    <h3>QR Code Pix de teste</h3>
                    {pixResult.encodedImage && (
                      <img
                        src={`data:image/png;base64,${pixResult.encodedImage}`}
                        alt="QR Code Pix do ambiente Sandbox"
                      />
                    )}
                    <p>Você também pode utilizar o código Pix abaixo:</p>
                    <textarea
                      readOnly
                      value={pixResult.payload || ""}
                      aria-label="Código Pix para copiar"
                    />
                    <button
                      type="button"
                      className="copy-pix-button"
                      onClick={() => navigator.clipboard.writeText(pixResult.payload || "")}
                      disabled={!pixResult.payload}
                    >
                      Copiar código Pix
                    </button>
                    {pixResult.expirationDate && (
                      <small>Expira em: {new Date(pixResult.expirationDate).toLocaleString("pt-BR")}</small>
                    )}
                  </div>
                )}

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
                <div className="gateway-status" aria-live="polite">
            <span className={"status-dot " + gatewayStatus} />
            <span>{gatewayMessage}</span>
          </div>
                <div className="gateway-footer">CREDENCIAIS PROTEGIDAS NO BACKEND</div>
              </article>

              <article className="activity-card" id="transactions">
                <div className="activity-heading">
                  <div>
                    <p className="eyebrow">ACOMPANHAMENTO</p>
                    <h2>Atividade recente</h2>
                  </div>
                  {payments.length > 0 && (
                    <button
                      className="clear-history-button"
                      type="button"
                      onClick={handleClearPayments}
                      disabled={clearingPayments}
                    >
                      {clearingPayments ? "Limpando..." : "Limpar histórico"}
                    </button>
                  )}
                </div>

                {loading ? (
                  <div className="empty-state">
                    <strong>Carregando cobranças...</strong>
                  </div>
                ) : payments.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">⌁</div>
                    <strong>Nenhuma transação ainda</strong>
                    <p>Quando você criar uma cobrança, as movimentações aparecerão aqui.</p>
                  </div>
                ) : (
                  <div className="transaction-list">
                    {payments.slice(0, 8).map((payment) => (
                      <div className="transaction-item" key={payment.id}>
                        <div className="transaction-main">
                          <strong>{payment.customer_name}</strong>
                          <span>{payment.description}</span>
                          <small>{formatDate(payment.created_at)}</small>
                        </div>
                        <div className="transaction-detail">
                          <strong>{formatCurrency(payment.amount)}</strong>
                          <span className={`payment-status ${payment.status}`}>
                            {payment.status === "pending" ? "Pendente" :
                              payment.status === "approved" ? "Aprovado" :
                              payment.status === "failed" ? "Falhou" :
                              payment.status === "expired" ? "Expirado" : "Cancelado"}
                          </span>
                        </div>

                        <button
                          className="delete-transaction-button"
                          type="button"
                          onClick={() => handleDeletePayment(payment)}
                          disabled={
                            deletingId === payment.id || clearingPayments
                          }
                          aria-label={`Excluir transação de ${payment.customer_name}`}
                        >
                          {deletingId === payment.id
                            ? "Excluindo..."
                            : "Excluir"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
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





