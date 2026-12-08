import { CampusRoom, RoomStatus } from "../../types/campus";

interface CampusSpacesTableProps {
  rooms: CampusRoom[];
  onUpdateRoomStatus: (roomId: string, status: RoomStatus) => void;
}

export function CampusSpacesTable({ rooms, onUpdateRoomStatus }: CampusSpacesTableProps) {
  return (
    <table className="w-full min-w-[820px] border-collapse text-left">
      <thead>
        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
          <th scope="col" className="py-2.5 px-4">
            Space
          </th>
          <th scope="col" className="py-2.5 px-4">
            Building / Type
          </th>
          <th scope="col" className="py-2.5 px-4 text-right">
            Capacity
          </th>
          <th scope="col" className="py-2.5 px-4 text-right">
            HVAC Draw
          </th>
          <th scope="col" className="py-2.5 px-4">
            Capabilities
          </th>
          <th scope="col" className="py-2.5 px-4 text-right">
            Operational State
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200 text-xs">
        {rooms.length === 0 ? (
          <tr>
            <td colSpan={6} className="py-10 text-center text-slate-500">
              No campus spaces match the current filter.
            </td>
          </tr>
        ) : (
          rooms.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
              <td className="py-2.5 px-4">
                <div className="font-mono font-semibold text-slate-900">{r.code}</div>
                <div className="text-slate-600">{r.name}</div>
              </td>
              <td className="py-2.5 px-4">
                <div className="text-slate-900">{r.building}</div>
                <div className="text-slate-500">
                  {r.type} · {r.floor}
                </div>
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                {r.capacity}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                {r.baseHvacKw.toFixed(1)} kW
              </td>
              <td className="py-2.5 px-4 text-slate-600 max-w-xs">
                {r.equipment.join(" · ")}
                {r.adaAccessible ? " · ADA" : ""}
              </td>
              <td className="py-2.5 px-4 text-right">
                <select
                  value={r.operationalStatus}
                  aria-label={`Status for ${r.code}`}
                  onChange={(e) => onUpdateRoomStatus(r.id, e.target.value as RoomStatus)}
                  className={`px-2.5 py-1 text-xs font-medium border rounded-md bg-white cursor-pointer ${
                    r.operationalStatus === "Out of Service"
                      ? "border-red-300 text-red-700"
                      : r.operationalStatus === "Restricted"
                        ? "border-amber-300 text-amber-700"
                        : "border-slate-300 text-slate-800"
                  }`}
                >
                  <option value="Operational">Operational</option>
                  <option value="Restricted">Restricted</option>
                  <option value="Out of Service">Out of Service</option>
                </select>
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}
