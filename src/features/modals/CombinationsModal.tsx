import { useState } from "react";
import { Copy, ListPlus, Plus, Trash2 } from "lucide-react";
import { Button } from "../../components/UiPrimitives";
import { useModelStore } from "../../stores/useModelStore";
import { useUiStore } from "../../stores/useUiStore";
import { useViewportStore } from "../../stores/useViewportStore";
import { ModalShell } from "./ModalShell";

type Row = { id: string; name: string; values: string[] };

export function CombinationsModal() {
  const model = useModelStore((s) => s.model)!;
  const close = useUiStore((s) => s.closeModal);
  const [active, setActive] = useState(useViewportStore.getState().activeComboIndex);
  const patterns = model.load_patterns;
  const [rows, setRows] = useState<Row[]>(() => model.combinations.map((c) => ({
    id: c.id, name: c.name,
    values: patterns.map((p) => String(c.factors.find(([id]) => id === p.id)?.[1] ?? 0)),
  })));
  function add(source?: Row) {
    let n = rows.length + 1;
    while (rows.some((r) => r.id === "C" + n || r.name === "Combo " + n)) n++;
    setRows([...rows, { id: "C" + n, name: "Combo " + n,
      values: source ? [...source.values] : patterns.map(() => "0") }]);
    setActive(rows.length);
  }
  const problem = rows.length === 0 ? "Add at least one combination." : rows.map((row, i) => {
    const name = row.name.trim();
    if (!name || /["\r\n]/.test(name)) return "Enter a name without double quotes for row " + (i + 1) + ".";
    if (rows.some((r, j) => i !== j && r.name.trim().toLowerCase() === name.toLowerCase()))
      return "Combination names must be unique.";
    if (row.values.some((v) => v.trim() === "" || !Number.isFinite(Number(v)))) return name + " needs a number in each column.";
    if (!row.values.some((v) => Number(v) !== 0)) return name + " needs at least one nonzero factor.";
    return "";
  }).find(Boolean);
  function apply() {
    if (problem) return;
    const combinations = rows.map((row) => ({
      id: row.id, name: row.name.trim(),
      factors: patterns.map((p, i): [string, number] => [p.id, Number(row.values[i])]).filter(([, v]) => v !== 0),
    }));
    if (JSON.stringify(combinations) !== JSON.stringify(model.combinations))
      useModelStore.getState().commitModelEdit((m) => ({ ...m, combinations }));
    useViewportStore.getState().setActiveComboIndex(Math.min(active, rows.length - 1));
    close();
  }
  return <ModalShell title="Load Combinations" icon={<ListPlus size={18} />} onClose={close}
    subtitle="Linear addition · Select the active row. Use 0 to exclude a pattern or a negative factor to reverse it."
    widthClass="max-w-[900px]" footer={<>
      <Button variant="secondary" onClick={close}>Cancel</Button>
      <Button variant="primary" disabled={!!problem} onClick={apply}>Apply Combinations</Button>
    </>}>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="text-slate-500"><tr><th className="p-2">Use</th><th>Name</th>
          {patterns.map((p) => <th className="p-2" key={p.id}>{p.name}</th>)}<th>Actions</th></tr></thead>
        <tbody>{rows.map((row, i) => {
          function update(change: Partial<Row>) {
            setRows(rows.map((r, j) => i === j ? { ...r, ...change } : r));
            setActive(i);
          }
          return <tr key={row.id} className={active === i ? "bg-blue-50" : "border-t border-slate-100"}>
            <td className="p-2"><input type="radio" name="active" aria-label={"Use " + row.name} checked={i === active} onChange={() => setActive(i)} /></td>
            <td><input className="input-inset min-w-48 w-full p-2 rounded-lg" aria-label={"Combination " + (i+1)} value={row.name} onChange={(e) => update({ name: e.target.value })} /></td>
            {row.values.map((v, k) => <td key={k} className="p-1.5">
              <input className="input-inset w-full min-w-16 rounded-lg p-2 font-mono" type="number" step="any"
                aria-label={row.name + " " + patterns[k].name} value={v}
                onChange={(e) => update({ values: row.values.map((old, j) => k === j ? e.target.value : old) })} />
            </td>)}
            <td className="whitespace-nowrap">
              <button className="cursor-pointer p-2 text-blue-700" title="Duplicate combination" onClick={() => add(row)}><Copy size={15}/></button>
              <button className="cursor-pointer p-2 text-red-600 disabled:opacity-30" title="Delete combination" disabled={rows.length <= 1}
                onClick={() => { setRows(rows.filter((_, j) => i !== j)); setActive(i < active ? active - 1 : Math.min(active, rows.length - 2)); }}><Trash2 size={15}/></button>
            </td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <div className="mt-4 flex items-center gap-4">
      <Button variant="secondary" onClick={() => add()}><Plus size={15}/> Add Combination</Button>
      {problem ? <span role="alert" className="text-xs text-red-700">{problem}</span> :
        <span className="font-mono text-xs text-blue-800">{rows[active]?.values.map((v,i) => Number(v) ? Number(v) + " × " + patterns[i].name : "").filter(Boolean).join(" + ").replaceAll("+ -","− ")}</span>}
    </div>
  </ModalShell>;
}
