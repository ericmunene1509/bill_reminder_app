import { useEffect, useState, useRef, useMemo } from "react";

interface Bill {
  id?: number;
  Id?: number;
  Name: string;
  Amount: number;
  DueDate: string;
  TimeToPay?: string | null;
  Recurring?: boolean;
  RecurringFrequency?: string;
  Category?: string;
  NotificationMinutes?: number;
  Status?: string;
}

interface BillListProps {
  refreshKey: number;
  onBillsChanged?: () => void;
  highlightBillId?: number | null;
  onHighlightDone?: () => void;
  filter?: "all" | "pending" | "paid";
}

type PaymentMethod = "paybill" | "buygoods" | "sendmoney";
type PaymentStep = "select" | "details" | "processing" | "success" | "error";

interface PaymentData {
  method: PaymentMethod;
  businessNumber?: string;
  accountNumber?: string;
  tillNumber?: string;
  phoneNumber?: string;
  amount?: number;
}

export default function BillList({ refreshKey, onBillsChanged, highlightBillId, onHighlightDone, filter = "all" }: BillListProps) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentBill, setPaymentBill] = useState<Bill | null>(null);
  const [paymentBillId, setPaymentBillId] = useState<number | null>(null);
  const [paymentStep, setPaymentStep] = useState<PaymentStep>("select");
  const [paymentData, setPaymentData] = useState<PaymentData>({ method: "paybill" });
  const [errorMessage, setErrorMessage] = useState("");
  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetch("/api/bills")
      .then((res) => res.json())
      .then((data) => {
        // Filter based on filter prop
        let filteredBills = data;
        if (filter === "pending") {
          filteredBills = data.filter((bill: Bill) => bill.Status !== "paid");
        } else if (filter === "paid") {
          filteredBills = data.filter((bill: Bill) => bill.Status === "paid");
        }
        setBills(filteredBills);
      })
      .catch((err) => console.error("Error fetching bills:", err));
  }, [refreshKey, filter]);

  // Get unique categories
  const categories = useMemo(() => {
    const cats = new Set(bills.map(b => b.Category || "Other"));
    return ["All", ...Array.from(cats).sort()];
  }, [bills]);

  // Filter bills by category
  const filteredBills = useMemo(() => {
    if (categoryFilter === "All") return bills;
    return bills.filter(b => (b.Category || "Other") === categoryFilter);
  }, [bills, categoryFilter]);

  // Handle highlight effect
  useEffect(() => {
    if (highlightBillId) {
      const billElement = document.querySelector(`[data-bill-id="${highlightBillId}"]`);
      if (billElement) {
        billElement.classList.add('bill-highlight');
        if (highlightTimeoutRef.current) {
          clearTimeout(highlightTimeoutRef.current);
        }
        highlightTimeoutRef.current = setTimeout(() => {
          billElement.classList.remove('bill-highlight');
          if (onHighlightDone) {
            onHighlightDone();
          }
        }, 3000);
      }
    }
    return () => {
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, [highlightBillId, onHighlightDone]);

  const openPaymentModal = (bill: Bill) => {
    const billId = bill.Id ?? bill.id;
    if (!billId) return;
    setPaymentBill(bill);
    setPaymentBillId(billId);
    setShowPaymentModal(true);
    setPaymentStep("select");
    setPaymentData({ method: "paybill", amount: bill.Amount });
    setErrorMessage("");
  };

  const closePaymentModal = () => {
    setShowPaymentModal(false);
    setPaymentBill(null);
    setPaymentBillId(null);
    setPaymentStep("select");
    setPaymentData({ method: "paybill" });
    setErrorMessage("");
  };

  const handleMethodSelect = (method: PaymentMethod) => {
    setPaymentData((prev) => ({ ...prev, method, amount: paymentBill?.Amount }));
    setPaymentStep("details");
  };

  const handlePaymentChange = (field: string, value: string) => {
    setPaymentData((prev) => ({ ...prev, [field]: value }));
  };

  const initiateMpesaPayment = async () => {
    if (!paymentBill || !paymentData.amount) return;

    setPaymentStep("processing");
    setErrorMessage("");

    try {
      let phoneNumber = "";
      if (paymentData.method === "sendmoney") {
        phoneNumber = paymentData.phoneNumber || "";
      } else {
        phoneNumber = "254708374371";
      }

      const response = await fetch("/api/payment/stkpush", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: phoneNumber,
          amount: paymentData.amount,
          paymentMethod: paymentData.method,
          accountReference: paymentData.method === "paybill"
            ? paymentData.accountNumber
            : paymentBill.Name,
          transactionDesc: `Pay ${paymentBill.Name}`
        })
      });

      const data = await response.json();

      if (data.success) {
        setPaymentStep("success");

        if (paymentBill?.Recurring && paymentBillId) {
          // For recurring bills, reschedule to next period based on frequency
          const currentDueDate = new Date(paymentBill.DueDate);
          const nextDueDate = new Date(currentDueDate);
          const frequency = paymentBill.RecurringFrequency || 'monthly';

          switch (frequency) {
            case 'weekly':
              nextDueDate.setDate(nextDueDate.getDate() + 7);
              break;
            case 'biweekly':
              nextDueDate.setDate(nextDueDate.getDate() + 14);
              break;
            case 'monthly':
              nextDueDate.setMonth(nextDueDate.getMonth() + 1);
              break;
            case 'yearly':
              nextDueDate.setFullYear(nextDueDate.getFullYear() + 1);
              break;
            default:
              nextDueDate.setMonth(nextDueDate.getMonth() + 1);
          }

          const nextDueDateStr = nextDueDate.toISOString().split('T')[0];

          await fetch(`/api/bills/${paymentBillId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              DueDate: nextDueDateStr
            })
          });
        } else if (paymentBillId) {
          // For non-recurring bills, mark as paid (goes to history)
          await fetch(`/api/bills/${paymentBillId}/pay`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ paymentMethod: paymentData.method })
          });
        }

        setTimeout(() => {
          closePaymentModal();
          if (onBillsChanged) {
            onBillsChanged();
          }
        }, 3000);
      } else {
        setPaymentStep("error");
        setErrorMessage(data.error || "Payment failed. Please try again.");
      }
    } catch (error) {
      console.error("M-Pesa payment error:", error);
      setPaymentStep("error");
      setErrorMessage("Failed to initiate payment. Please try again.");
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`/api/bills/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        throw new Error("Failed to delete bill");
      }
    } catch (err) {
      console.error("Error deleting bill:", err);
    }
  };

  const startReschedule = (bill: Bill) => {
    const billId = bill.Id ?? bill.id;
    if (!billId) return;

    const existingDate = new Date(bill.DueDate);
    const isoDate = existingDate.toISOString().split("T")[0];

    setEditingId(billId);
    setEditDate(isoDate);
    setEditTime(bill.TimeToPay ?? "");
  };

  const cancelReschedule = () => {
    setEditingId(null);
    setEditDate("");
    setEditTime("");
  };

  const saveReschedule = async (id: number) => {
    try {
      const body = {
        DueDate: editDate,
        TimeToPay: editTime || null,
      };
      const res = await fetch(`/api/bills/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw new Error("Failed to reschedule bill");
      }
      cancelReschedule();
      if (onBillsChanged) {
        onBillsChanged();
      }
    } catch (err) {
      console.error("Error rescheduling bill:", err);
    }
  };

  const isPaymentValid = () => {
    const { method, businessNumber, accountNumber, tillNumber, phoneNumber } = paymentData;
    if (method === "paybill") {
      return businessNumber && businessNumber.length >= 5 && accountNumber && accountNumber.length > 0;
    } else if (method === "buygoods") {
      return tillNumber && tillNumber.length >= 5;
    } else if (method === "sendmoney") {
      return phoneNumber && phoneNumber.length >= 10;
    }
    return false;
  };

  if (!bills.length) {
    return (
      <p className="bill-list-empty">
        You don't have any bills yet. Add your first one on the left.
      </p>
    );
  }

  return (
    <div className="bill-list">
      <div className="category-filter" style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <label htmlFor="category-filter" style={{ fontWeight: 500 }}>Filter by Category:</label>
        <select
          id="category-filter"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{
            padding: '6px 12px',
            borderRadius: '4px',
            border: '1px solid #ccc',
            fontSize: '14px',
            backgroundColor: 'white'
          }}
        >
          {categories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>
      {filteredBills.length === 0 ? (
        <p style={{ textAlign: 'center', color: '#666', padding: '20px' }}>
          {bills.length === 0 ? 'No bills yet. Add one above!' : 'No bills in this category.'}
        </p>
      ) : (
        filteredBills.map((bill) => {
          const billId = bill.Id ?? bill.id;

          const amount = new Intl.NumberFormat("en-KE", {
            style: "currency",
            currency: "KES",
          }).format(bill.Amount);

          const dueDate = new Date(bill.DueDate);
          const formattedDate = dueDate.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          });

          return (
            <article key={billId} className="bill-row" data-bill-id={billId}>
              <div>
                <div className="bill-name">{bill.Name}</div>
                <div className="bill-meta">
                  {bill.Recurring && <span className="pill">{bill.RecurringFrequency || 'Recurring'}</span>}
                  {bill.Category && <span className="pill category-pill">{bill.Category}</span>}
                </div>
              </div>

              <div className="bill-row-due">
                <div className="bill-row-due-inner">
                  <span className="badge-date">
                    <span role="img" aria-label="calendar">
                      📅
                    </span>
                    Due {formattedDate}
                  </span>
                  {bill.TimeToPay && (
                    <span className="badge-time">
                      <span role="img" aria-label="clock">
                        ⏰
                      </span>
                      {bill.TimeToPay}
                    </span>
                  )}
                </div>
              </div>

              <div className="bill-row-amount">
                {amount}
                {editingId === billId ? (
                  <div className="bill-actions bill-actions-editing">
                    <div className="bill-reschedule-inputs">
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                      />
                      <input
                        type="time"
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                      />
                    </div>
                    <div className="bill-reschedule-buttons">
                      <button
                        type="button"
                        className="bill-save-btn"
                        onClick={() => billId && saveReschedule(billId)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="bill-cancel-btn"
                        onClick={cancelReschedule}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bill-actions">
                    <button
                      type="button"
                      className="bill-primary-btn"
                      onClick={() => openPaymentModal(bill)}
                    >
                      Pay now
                    </button>
                    <button
                      type="button"
                      className="bill-secondary-btn"
                      onClick={() => startReschedule(bill)}
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      className="bill-delete-btn"
                      onClick={() => {
                        if (window.confirm(`Delete "${bill.Name}"?`)) {
                          const id = bill.Id ?? bill.id;
                          if (id) {
                            handleDelete(id).then(() => {
                              if (onBillsChanged) onBillsChanged();
                            });
                          }
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })
      )}

      {showPaymentModal && paymentBill && (
        <div className="modal-overlay" onClick={closePaymentModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            {paymentStep === "select" && (
              <>
                <h3>Select Payment Method</h3>
                <p className="modal-bill-info">
                  Paying <strong>{paymentBill.Name}</strong> for{" "}
                  <strong>
                    {new Intl.NumberFormat("en-KE", {
                      style: "currency",
                      currency: "KES",
                    }).format(paymentBill.Amount)}
                  </strong>
                </p>
                <div className="payment-methods">
                  <button type="button" className="payment-method-btn" onClick={() => handleMethodSelect("paybill")}>
                    <span className="payment-icon">📱</span>
                    <div className="payment-info">
                      <span className="payment-name">Paybill</span>
                      <span className="payment-desc">Pay bills, utilities, loans</span>
                    </div>
                  </button>
                  <button type="button" className="payment-method-btn" onClick={() => handleMethodSelect("buygoods")}>
                    <span className="payment-icon">🛒</span>
                    <div className="payment-info">
                      <span className="payment-name">Buy Goods</span>
                      <span className="payment-desc">Pay for goods and services</span>
                    </div>
                  </button>
                  <button type="button" className="payment-method-btn" onClick={() => handleMethodSelect("sendmoney")}>
                    <span className="payment-icon">💸</span>
                    <div className="payment-info">
                      <span className="payment-name">Send Money</span>
                      <span className="payment-desc">Send to phone number</span>
                    </div>
                  </button>
                </div>
                <div className="modal-actions">
                  <button type="button" className="modal-cancel-btn" onClick={closePaymentModal}>Cancel</button>
                </div>
              </>
            )}

            {paymentStep === "details" && (
              <>
                <h3>
                  {paymentData.method === "paybill" && "Paybill Details"}
                  {paymentData.method === "buygoods" && "Buy Goods Details"}
                  {paymentData.method === "sendmoney" && "Send Money Details"}
                </h3>
                <p className="modal-bill-info">
                  Paying <strong>{paymentBill.Name}</strong> for{" "}
                  <strong>{new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" }).format(paymentBill.Amount)}</strong>
                </p>
                <div className="payment-form">
                  {paymentData.method === "paybill" && (
                    <>
                      <div className="form-group">
                        <label>Business Number</label>
                        <input type="text" placeholder="e.g., 123456" value={paymentData.businessNumber || ""} onChange={(e) => handlePaymentChange("businessNumber", e.target.value)} />
                      </div>
                      <div className="form-group">
                        <label>Account Number</label>
                        <input type="text" placeholder="e.g., BILL001" value={paymentData.accountNumber || ""} onChange={(e) => handlePaymentChange("accountNumber", e.target.value)} />
                      </div>
                    </>
                  )}
                  {paymentData.method === "buygoods" && (
                    <div className="form-group">
                      <label>Till Number</label>
                      <input type="text" placeholder="e.g., 123456" value={paymentData.tillNumber || ""} onChange={(e) => handlePaymentChange("tillNumber", e.target.value)} />
                    </div>
                  )}
                  {paymentData.method === "sendmoney" && (
                    <div className="form-group">
                      <label>Phone Number</label>
                      <input type="tel" placeholder="e.g., 0712345678" value={paymentData.phoneNumber || ""} onChange={(e) => handlePaymentChange("phoneNumber", e.target.value)} />
                    </div>
                  )}
                  <div className="form-group">
                    <label>Amount (KES)</label>
                    <input type="number" value={paymentBill.Amount} disabled className="amount-display" />
                  </div>
                </div>
                <div className="modal-actions">
                  <button type="button" className="modal-cancel-btn" onClick={() => setPaymentStep("select")}>Back</button>
                  <button type="button" className="modal-confirm-btn mpesa-btn" disabled={!isPaymentValid()} onClick={initiateMpesaPayment}>Pay with M-Pesa</button>
                </div>
              </>
            )}

            {paymentStep === "processing" && (
              <div className="payment-processing">
                <div className="spinner"></div>
                <p>Initiating M-Pesa payment...</p>
                <p className="processing-subtitle">Check your phone for the STK push prompt</p>
              </div>
            )}

            {paymentStep === "success" && (
              <div className="payment-success">
                <span className="success-icon">✅</span>
                <p>Payment initiated successfully!</p>
                <p className="success-subtitle">
                  {paymentBill.Recurring ? "Bill rescheduled to next month. Enter your M-Pesa PIN." : "Enter your M-Pesa PIN on your phone to complete payment"}
                </p>
              </div>
            )}

            {paymentStep === "error" && (
              <div className="payment-error">
                <span className="error-icon">❌</span>
                <p>{errorMessage || "Payment failed"}</p>
                <div className="modal-actions">
                  <button type="button" className="modal-cancel-btn" onClick={() => setPaymentStep("details")}>Try Again</button>
                  <button type="button" className="modal-cancel-btn" onClick={closePaymentModal}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )
      }
    </div >
  );
}
