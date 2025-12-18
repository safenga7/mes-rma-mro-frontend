"use client";

import { useState } from "react";

export default function ProcurementPage() {
  const [tab, setTab] = useState<"shortages" | "quotes" | "drafts">("shortages");

  const shortages = [
    { id: "MAT200", name: "Resistor Pack", need: 110 },
    { id: "MAT300", name: "Sensor Unit", need: 45 },
  ];

  const quotes = [
    { supplier: "ElectroSupply", item: "Resistor Pack", price: 3.5, lead: 5, score: 92 },
    { supplier: "TechParts", item: "Resistor Pack", price: 3.2, lead: 7, score: 89 },
    { supplier: "RoboComponents", item: "Sensor Unit", price: 15, lead: 10, score: 95 },
  ];

  const drafts = [
    { id: "PO-101", supplier: "ElectroSupply", total: 400, status: "Pending" },
    { id: "PO-102", supplier: "RoboComponents", total: 675, status: "Approved" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Procurement</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setTab("shortages")}
            className={`px-3 py-1.5 rounded-2xl border text-sm ${
              tab === "shortages"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            Shortages
          </button>
          <button
            onClick={() => setTab("quotes")}
            className={`px-3 py-1.5 rounded-2xl border text-sm ${
              tab === "quotes"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            Supplier Quotes
          </button>
          <button
            onClick={() => setTab("drafts")}
            className={`px-3 py-1.5 rounded-2xl border text-sm ${
              tab === "drafts"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "hover:bg-slate-50 dark:hover:bg-slate-800"
            }`}
          >
            PO Drafts
          </button>
        </div>
      </div>

      {tab === "shortages" && (
        <div className="kpi-card">
          <h2 className="text-lg font-medium mb-3">Material Shortages</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 dark:text-slate-400">
                <th className="py-2">ID</th>
                <th className="py-2">Material</th>
                <th className="py-2">Need to Buy</th>
              </tr>
            </thead>
            <tbody>
              {shortages.map((m, i) => (
                <tr key={i} className="border-t dark:border-slate-800">
                  <td className="py-2 font-mono">{m.id}</td>
                  <td className="py-2">{m.name}</td>
                  <td className="py-2 font-bold text-red-600">{m.need}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "quotes" && (
        <div className="kpi-card">
          <h2 className="text-lg font-medium mb-3">Supplier Quotes</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 dark:text-slate-400">
                <th className="py-2">Supplier</th>
                <th className="py-2">Item</th>
                <th className="py-2">Price</th>
                <th className="py-2">Lead Time (days)</th>
                <th className="py-2">Score</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q, i) => (
                <tr key={i} className="border-t dark:border-slate-800">
                  <td className="py-2">{q.supplier}</td>
                  <td className="py-2">{q.item}</td>
                  <td className="py-2">{q.price}</td>
                  <td className="py-2">{q.lead}</td>
                  <td className="py-2 font-bold text-green-600">{q.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "drafts" && (
        <div className="kpi-card">
          <h2 className="text-lg font-medium mb-3">Purchase Order Drafts</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 dark:text-slate-400">
                <th className="py-2">PO ID</th>
                <th className="py-2">Supplier</th>
                <th className="py-2">Total (₽)</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((d, i) => (
                <tr key={i} className="border-t dark:border-slate-800">
                  <td className="py-2 font-mono">{d.id}</td>
                  <td className="py-2">{d.supplier}</td>
                  <td className="py-2">{d.total}</td>
                  <td
                    className={`py-2 font-medium ${
                      d.status === "Approved"
                        ? "text-green-600"
                        : "text-yellow-600"
                    }`}
                  >
                    {d.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
