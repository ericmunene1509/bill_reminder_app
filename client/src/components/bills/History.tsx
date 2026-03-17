 import { useEffect, useState } from "react";

interface PaidBill {
    id?: number;
    Id?: number;
    Name: string;
    Amount: number;
    DueDate: string;
    PaidAt?: string;
    PaidVia?: string;
    Category?: string;
}

interface HistoryProps {
    refreshKey: number;
}

export default function History({ refreshKey }: HistoryProps) {
    const [history, setHistory] = useState<PaidBill[]>([]);
    const [isExpanded, setIsExpanded] = useState(false);

    useEffect(() => {
        fetch("/api/bills/history")
            .then((res) => res.json())
            .then((data) => setHistory(data))
            .catch((err) => console.error("Error fetching history:", err));
    }, [refreshKey]);

    const handleDelete = async (id: number) => {
        try {
            await fetch(`/api/bills/${id}`, { method: "DELETE" });
            setHistory(history.filter((b) => (b.Id ?? b.id) !== id));
        } catch (err) {
            console.error("Error deleting history item:", err);
        }
    };

    if (history.length === 0) {
        return null;
    }

    const totalPaid = history.reduce((sum, bill) => sum + bill.Amount, 0);

    return (
        <section className="history-section" style={{ marginTop: "24px" }}>
            <div
                className="history-header"
                onClick={() => setIsExpanded(!isExpanded)}
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "12px 16px",
                    background: "linear-gradient(135deg, #16a34a, #15803d)",
                    borderRadius: "8px",
                    color: "white",
                    cursor: "pointer",
                }}
            >
                <div>
                    <h3 style={{ margin: 0, fontSize: "16px" }}>📋 Payment History</h3>
                    <small style={{ opacity: 0.9 }}>
                        {history.length} bills paid • KES {totalPaid.toLocaleString()}
                    </small>
                </div>
                <span style={{ fontSize: "20px" }}>{isExpanded ? "▲" : "▼"}</span>
            </div>

            {isExpanded && (
                <div
                    className="history-list"
                    style={{
                        marginTop: "12px",
                        border: "1px solid #e5e7eb",
                        borderRadius: "8px",
                        overflow: "hidden",
                    }}
                >
                    {history.map((bill) => {
                        const paidDate = bill.PaidAt ? new Date(bill.PaidAt) : null;
                        return (
                            <div
                                key={bill.Id ?? bill.id}
                                className="history-item"
                                style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    padding: "12px 16px",
                                    borderBottom: "1px solid #e5e7eb",
                                    background: "#fff",
                                }}
                            >
                                <div>
                                    <div style={{ fontWeight: 500 }}>{bill.Name}</div>
                                    <div style={{ fontSize: "12px", color: "#666" }}>
                                        Paid: {paidDate?.toLocaleDateString()} • {bill.PaidVia}
                                    </div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                    <span style={{ fontWeight: 600, color: "#16a34a" }}>
                                        KES {bill.Amount.toLocaleString()}
                                    </span>
                                    <button
                                        onClick={() => {
                                            const id = bill.Id ?? bill.id;
                                            if (id && window.confirm("Delete this history item?")) {
                                                handleDelete(id);
                                            }
                                        }}
                                        style={{
                                            padding: "4px 8px",
                                            background: "#fee2e2",
                                            color: "#dc2626",
                                            border: "none",
                                            borderRadius: "4px",
                                            cursor: "pointer",
                                            fontSize: "12px",
                                        }}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
