import React, { useEffect, useState } from "react";

interface Bill {
  Id: number;
  Name: string;
  Amount: number;
  DueDate: string;
}

export default function BillList() {
  const [bills, setBills] = useState<Bill[]>([]);

  useEffect(() => {
    fetch("http://localhost:5000/api/bills")
      .then(res => res.json())
      .then(data => setBills(data))
      .catch(err => console.error("Error fetching bills:", err));
  }, []);

  return (
    <div className="p-4">
      <h1 className="text-xl font-bold mb-4">Bills</h1>
      {bills.length === 0 ? (
        <p>No bills found</p>
      ) : (
        <ul className="space-y-2">
          {bills.map(bill => (
            <li
              key={bill.Id}
              className="flex justify-between bg-gray-100 p-2 rounded"
            >
              <span>{bill.Name}</span>
              <span>${bill.Amount}</span>
              <span>
                {new Date(bill.DueDate).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}