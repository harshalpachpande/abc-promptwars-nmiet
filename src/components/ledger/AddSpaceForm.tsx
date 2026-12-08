import { FormEvent, useState } from "react";
import { X } from "lucide-react";
import { BuildingName, CampusRoom, EquipmentTag, RoomType } from "../../types/campus";

const BUILDINGS: BuildingName[] = [
  "North Engineering Hall",
  "Turing Science Annex",
  "Mercer Humanities Quad",
  "Founders Auditorium Wing",
];

const ROOM_TYPES: RoomType[] = [
  "Seminar Room",
  "Lecture Hall",
  "Wet Lab",
  "Electronics Lab",
  "Design Studio",
  "Auditorium",
];

const EQUIPMENT_LIST: EquipmentTag[] = [
  "4K Dual Projection",
  "Wet Lab Fume Hood",
  "Oscilloscope Benches",
  "Lecture Capture Rig",
  "Movable Acoustic Walls",
  "High-Density Power",
];

interface AddSpaceFormProps {
  onAddRoom: (room: Omit<CampusRoom, "id">) => void;
  onClose: () => void;
}

export function AddSpaceForm({ onAddRoom, onClose }: AddSpaceFormProps) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [building, setBuilding] = useState<BuildingName>("North Engineering Hall");
  const [floor, setFloor] = useState("1st Floor");
  const [type, setType] = useState<RoomType>("Seminar Room");
  const [capacity, setCapacity] = useState(32);
  const [baseHvacKw, setBaseHvacKw] = useState(3.4);
  const [adaAccessible, setAdaAccessible] = useState(true);
  const [equipment, setEquipment] = useState<EquipmentTag[]>(["4K Dual Projection"]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    onAddRoom({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      building,
      floor: floor.trim() || "1st Floor",
      type,
      capacity: Math.max(4, capacity),
      baseHvacKw: Math.max(1, baseHvacKw),
      idleHvacPenaltyKw: Number((Math.max(1, baseHvacKw) * 0.35).toFixed(1)),
      adaAccessible,
      equipment,
      operationalStatus: "Operational",
    });
    setCode("");
    setName("");
    onClose();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Register New Campus Space
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close form"
          className="text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label
            htmlFor="room-code-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Room Code
          </label>
          <input
            id="room-code-input"
            type="text"
            required
            placeholder="e.g. NEH-402"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
          />
        </div>
        <div className="sm:col-span-2">
          <label
            htmlFor="room-name-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Room Name
          </label>
          <input
            id="room-name-input"
            type="text"
            required
            placeholder="e.g. Robotics Fabrication Studio"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label
            htmlFor="room-floor-select"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Floor
          </label>
          <select
            id="room-floor-select"
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="Ground">Ground</option>
            <option value="1st Floor">1st Floor</option>
            <option value="2nd Floor">2nd Floor</option>
            <option value="3rd Floor">3rd Floor</option>
            <option value="4th Floor">4th Floor</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="col-span-2">
          <label
            htmlFor="room-building-select"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Building
          </label>
          <select
            id="room-building-select"
            value={building}
            onChange={(e) => setBuilding(e.target.value as BuildingName)}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            {BUILDINGS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="room-type-select"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Type
          </label>
          <select
            id="room-type-select"
            value={type}
            onChange={(e) => setType(e.target.value as RoomType)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            {ROOM_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="room-seats-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Seats
          </label>
          <input
            id="room-seats-input"
            type="number"
            min={4}
            max={400}
            value={capacity}
            onChange={(e) => setCapacity(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label
            htmlFor="room-hvac-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            HVAC kW
          </label>
          <input
            id="room-hvac-input"
            type="number"
            step="0.2"
            min={1}
            max={30}
            value={baseHvacKw}
            onChange={(e) => setBaseHvacKw(Number(e.target.value))}
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
        <span className="font-medium">Equipment:</span>
        {EQUIPMENT_LIST.map((tag) => (
          <label key={tag} className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={equipment.includes(tag)}
              onChange={() =>
                setEquipment((prev) =>
                  prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                )
              }
              className="accent-teal-700"
            />
            <span>{tag}</span>
          </label>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2">
        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={adaAccessible}
            onChange={(e) => setAdaAccessible(e.target.checked)}
            className="accent-teal-700"
          />
          <span>ADA Step-Free Accessible</span>
        </label>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
        >
          Save Campus Space
        </button>
      </div>
    </form>
  );
}
