import React, { useEffect, useState } from "react";
import moment from "moment-timezone";
import { Button, Card, Input, Row, Col, Select } from "antd";
import * as ct from "countries-and-timezones";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const { Option } = Select;
const LOCAL_STORAGE_KEY = "multiTimezoneColumns";
const LOCAL_STORAGE_PIN_KEY = "multiTimezonePinnedId";

interface Column {
  id: string;
  zone: string;
  time: string;
}

const allTimeZones = moment.tz.names();
const zoneFlagMap: Record<string, string> = {};

const toFlagEmoji = (countryCode: string) => {
  if (!countryCode || countryCode.length !== 2) return "";
  const codePoints = countryCode
    .toUpperCase()
    .split("")
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
};

for (const tz of allTimeZones) {
  const country = ct.getCountryForTimezone(tz);
  if (country?.id) zoneFlagMap[tz] = toFlagEmoji(country.id);
}

// Візуальний годинник
const Clock: React.FC<{ time: string }> = ({ time }) => {
  if (!time) return null;
  const [hours, minutes] = time.split(":").map(Number);
  const hourDeg = (hours % 12) * 30 + minutes * 0.5;
  const minDeg = minutes * 6;

  return (
    <svg width="80" height="80" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="48" stroke="#1890ff" strokeWidth="3" fill="#f0f5ff" />
      <line
        x1="50"
        y1="50"
        x2={50 + 25 * Math.sin((Math.PI * hourDeg) / 180)}
        y2={50 - 25 * Math.cos((Math.PI * hourDeg) / 180)}
        stroke="#1890ff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <line
        x1="50"
        y1="50"
        x2={50 + 35 * Math.sin((Math.PI * minDeg) / 180)}
        y2={50 - 35 * Math.cos((Math.PI * minDeg) / 180)}
        stroke="#ff4d4f"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="50" cy="50" r="2" fill="#000" />
    </svg>
  );
};

const SortableCard: React.FC<{
  col: Column;
  index: number;
  onTimeChange: (id: string, value: string) => void;
  onRemove: (id: string) => void;
  onPin: (id: string) => void;
  isPinned: boolean;
}> = ({ col, onTimeChange, onRemove, onPin, isPinned }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: col.id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.9 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <Card
        style={{
          textAlign: "center",
          minWidth: 260,
          minHeight: 220,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          position: "relative",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
        }}
        bodyStyle={{ padding: "16px 0 12px" }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            width: "100%",
            boxSizing: "border-box",
            marginBottom: 12,
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              fontWeight: "bold",
              fontSize: 18,
              lineHeight: 1.2,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              flex: 1,
              paddingRight: 8,
            }}
            title={col.zone}
          >
            <span style={{ fontSize: 20, flexShrink: 0 }}>{zoneFlagMap[col.zone] ?? ""}</span>
            <span>{col.zone}</span>
          </div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Button size="small" onClick={() => onPin(col.id)}>
              <span style={{ fontSize: 14 }}>{isPinned ? "📌" : "📍"}</span>
            </Button>
            <Button
              size="small"
              {...attributes}
              {...listeners}
              style={{ cursor: "grab", padding: "4px 8px" }}
            >
              <span
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, 4px)",
                  gridAutoRows: "4px",
                  gap: "2px",
                  width: 11,
                  height: 15,
                  alignItems: "center",
                  justifyItems: "center",
                }}
              >
                {Array.from({ length: 6 }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      width: 3,
                      height: 3,
                      borderRadius: "50%",
                      background: "#555",
                      display: "block",
                    }}
                  />
                ))}
              </span>
            </Button>
          </div>
        </div>
        <div style={{ marginTop: 6 }}>
          <Clock time={col.time} />
        </div>
        <Input
          type="time"
          value={col.time}
          onChange={(e) => onTimeChange(col.id, e.target.value)}
          style={{ marginTop: 12 }}
        />
        <Button type="link" danger onClick={() => onRemove(col.id)} style={{ marginTop: "auto" }}>
          Видалити
        </Button>
      </Card>
    </div>
  );
};

const MultiTimezoneConverter: React.FC = () => {
  const [columns, setColumns] = useState<Column[]>([]);
  const [selectedZone, setSelectedZone] = useState<string>(allTimeZones[0]);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [autoNow, setAutoNow] = useState<boolean>(false);

  // Завантаження колонок з localStorage
  useEffect(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) setColumns(JSON.parse(saved) as Column[]);
    const savedPinned = localStorage.getItem(LOCAL_STORAGE_PIN_KEY);
    if (savedPinned) setPinnedId(savedPinned);
  }, []);

  const saveColumns = (newColumns: Column[]) => {
    setColumns(newColumns);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newColumns));
  };

  const savePinnedId = (id: string | null) => {
    setPinnedId(id);
    if (id) localStorage.setItem(LOCAL_STORAGE_PIN_KEY, id);
    else localStorage.removeItem(LOCAL_STORAGE_PIN_KEY);
  };

  const addColumn = () => {
    if (!columns.find((c) => c.zone === selectedZone)) {
      const newColumns = [...columns, { id: Date.now().toString(), zone: selectedZone, time: "" }];
      saveColumns(newColumns);
    }
  };

  const removeColumn = (id: string) => {
    const newColumns = columns.filter((c) => c.id !== id);
    saveColumns(newColumns);
    if (pinnedId === id) savePinnedId(null);
  };

  const handleTimeChange = (id: string, value: string) => {
    setAutoNow(false);
    const changedColumn = columns.find((c) => c.id === id);
    if (!changedColumn) return;

    const newColumns = columns.map((c) => {
      if (c.id === id) return { ...c, time: value };
      if (value) {
        const newTime = moment.tz(value, "HH:mm", changedColumn.zone)
          .clone()
          .tz(c.zone)
          .format("HH:mm");
        return { ...c, time: newTime };
      }
      return { ...c, time: "" };
    });

    saveColumns(newColumns);
  };

  const resetToNow = () => {
    const userZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = moment.tz(userZone);

    const newColumns = columns.map((c) => {
      const newTime = now.clone().tz(c.zone).format("HH:mm");
      return { ...c, time: newTime };
    });

    saveColumns(newColumns);
    setAutoNow(true);
  };

  const sensors = useSensors(useSensor(PointerSensor));

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = columns.findIndex((c) => c.id === active.id);
    const newIndex = columns.findIndex((c) => c.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const newColumns = arrayMove(columns, oldIndex, newIndex);
    saveColumns(newColumns);
  };

  const handlePinToggle = (id: string) => {
    savePinnedId(pinnedId === id ? null : id);
  };

  useEffect(() => {
    if (!autoNow) return;
    const intervalId = window.setInterval(() => {
      const userZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const now = moment.tz(userZone);
      setColumns((prev) => {
        const newColumns = prev.map((c) => ({
          ...c,
          time: now.clone().tz(c.zone).format("HH:mm"),
        }));
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newColumns));
        return newColumns;
      });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [autoNow]);

  useEffect(() => {
    const pinned = columns.find((c) => c.id === pinnedId);
    if (!pinned) {
      document.title = "Time Zone Converter";
      return;
    }
    const flag = zoneFlagMap[pinned.zone] ?? "";
    document.title = `${flag} ${pinned.zone} — ${pinned.time}`;
  }, [columns, pinnedId]);

  return (
    <div style={{ padding: 24 }}>
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col>
          <Select
            showSearch
            value={selectedZone}
            onChange={(v: string) => setSelectedZone(v)}
            style={{ width: 300 }}
            placeholder="Оберіть місто/таймзону"
            filterOption={(input, option) =>
              String(option?.value ?? "")
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          >
            {allTimeZones.map((tz) => (
              <Option key={tz} value={tz}>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 16,
                    lineHeight: 1.2,
                  }}
                >
                  <span style={{ fontSize: 18 }}>{zoneFlagMap[tz] ?? ""}</span>
                  <span>{tz}</span>
                </span>
              </Option>
            ))}
          </Select>
        </Col>
        <Col>
          <Button type="primary" onClick={addColumn}>
            Додати місто
          </Button>
        </Col>
        <Col>
          <Button onClick={resetToNow}>
            Скинути час до зараз
          </Button>
        </Col>
      </Row>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={columns.map((c) => c.id)}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 16,
            }}
          >
            {columns.map((col, index) => (
              <SortableCard
                key={col.id}
                col={col}
                index={index}
                onTimeChange={handleTimeChange}
                onRemove={removeColumn}
                onPin={handlePinToggle}
                isPinned={pinnedId === col.id}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};

export default MultiTimezoneConverter;
