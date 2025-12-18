"use client";

import { useState, useEffect } from "react";

type Item = {
  id: string;
  name: string;
  available: number;
  reserved: number;
  min: number;
  needToBuy: number;
};

type Movement = {
  id: string;
  time: string;
  itemId: string;
  itemName: string;
  type: "IN" | "OUT" | "RESERVE";
  qty: number;
  ref: string;
};

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);

  // تحميل البيانات (محاكاة API) — دلوقتي بنستخدم بيانات ثابتة من غير fetch
  useEffect(() => {
    async function loadDemo() {
      try {
        setLoading(true);
        // delay بسيط عشان نحس بالـ skeleton
        await new Promise((r) => setTimeout(r, 800));

        const demoItems: Item[] = [
          {
            id: "MAT100",
            name: "PCB Board",
            available: 120,
            reserved: 40,
            min: 100,
            needToBuy: 0,
          },
          {
            id: "MAT200",
            name: "Resistor Pack",
            available: 60,
            reserved: 50,
            min: 120,
            needToBuy: 110,
          },
          {
            id: "MAT300",
            name: "Sensor Unit",
            available: 15,
            reserved: 10,
            min: 50,
            needToBuy: 45,
          },
        ];

        setItems(demoItems);

        const demoMovements: Movement[] = [
          {
            id: "mv-001",
            time: new Date().toLocaleString(),
            itemId: demoItems[0].id,
            itemName: demoItems[0].name,
            type: "IN",
            qty: 120,
            ref: "PO-2025-001",
          },
          {
            id: "mv-002",
            time: new Date(Date.now() - 1000 * 60 * 20).toLocaleString(),
            itemId: demoItems[1].id,
            itemName: demoItems[1].name,
            type: "RESERVE",
            qty: 30,
            ref: "WO-TEST-001",
          },
          {
            id: "mv-003",
            time: new Date(Date.now() - 1000 * 60 * 60).toLocaleString(),
            itemId: demoItems[2].id,
            itemName: demoItems[2].name,
            type: "OUT",
            qty: 45,
            ref: "SHIP-001",
          },
        ];

        setMovements(demoMovements);
      } catch (e) {
        console.error("Failed to load inventory demo data", e);
      } finally {
        // مهم: نوقف الـloading حتى لو حصل error
        setLoading(false);
      }
    }

    loadDemo();
  }, []);

  function movementLabel(type: Movement["type"]) {
    if (type === "IN") return { label: "IN", cls: "bg-green-50 text-green-700 border-green-200" };
    if (type === "OUT") return { label: "OUT", cls: "bg-red-50 text-red-700 border-red-200" };
    return { label: "RESERVE", cls: "bg-amber-50 text-amber-700 border-amber-200" };
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold"> Inventory Overview</h1>

      {loading ? (
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-slate-200 rounded w-1/3" />
          <div className="h-6 bg-slate-200 rounded w-1/2" />
          <div className="h-6 bg-slate-200 rounded w-full" />
        </div>
      ) : (
        <>
          {/* Cards Overview */}
          <div className="grid md:grid-cols-4 gap-4">
            <div className="kpi-card">
              <div className="text-sm text-slate-500">Items</div>
              <div className="text-2xl font-bold">{items.length}</div>
            </div>
            <div className="kpi-card">
              <div className="text-sm text-slate-500">Need to Buy</div>
              <div className="text-2xl font-bold text-red-600">
                {items.filter((i) => i.needToBuy > 0).length}
              </div>
            </div>
            <div className="kpi-card">
              <div className="text-sm text-slate-500">Total Reserved</div>
              <div className="text-2xl font-bold">
                {items.reduce((a, i) => a + i.reserved, 0)}
              </div>
            </div>
            <div className="kpi-card">
              <div className="text-sm text-slate-500">Total Available</div>
              <div className="text-2xl font-bold text-green-600">
                {items.reduce((a, i) => a + i.available, 0)}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="kpi-card overflow-x-auto">
            <h2 className="text-lg font-medium mb-3">Inventory Items</h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2">ID</th>
                  <th className="py-2">Name</th>
                  <th className="py-2">Available</th>
                  <th className="py-2">Reserved</th>
                  <th className="py-2">Min</th>
                  <th className="py-2">Need to Buy</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t dark:border-slate-800">
                    <td className="py-2 font-mono">{item.id}</td>
                    <td className="py-2">{item.name}</td>
                    <td className="py-2">{item.available}</td>
                    <td className="py-2">{item.reserved}</td>
                    <td className="py-2">{item.min}</td>
                    <td className={`py-2 font-bold ${item.needToBuy > 0 ? "text-red-600" : "text-green-600"}`}>
                      {item.needToBuy > 0 ? item.needToBuy : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="kpi-card mt-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-medium">Recent Movements</h2>
              <span className="text-xs text-slate-500">
                {movements.length ? `Last ${movements.length} operations` : "No movements yet."}
              </span>
            </div>
            {movements.length === 0 ? (
              <p className="text-sm text-slate-500">
                No material movements have been recorded in this demo yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500">
                      <th className="py-2">Time</th>
                      <th className="py-2">Item</th>
                      <th className="py-2">Type</th>
                      <th className="py-2">Qty</th>
                      <th className="py-2">Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movements.map((mv) => {
                      const meta = movementLabel(mv.type);
                      return (
                        <tr key={mv.id} className="border-t dark:border-slate-800">
                          <td className="py-2 text-xs md:text-sm">{mv.time}</td>
                          <td className="py-2">
                            <div className="text-sm font-medium">{mv.itemName}</div>
                            <div className="text-xs text-slate-500 font-mono">{mv.itemId}</div>
                          </td>
                          <td className="py-2">
                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border ${meta.cls}`}>
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-2 font-mono">{mv.qty}</td>
                          <td className="py-2 text-xs md:text-sm">{mv.ref}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
