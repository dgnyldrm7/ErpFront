"use client";

import { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type {
  CollisionDetection,
  DragEndEvent,
  DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { moveKanbanOrder } from "@/features/export/orders/api";
import {
  ORDER_PRIORITY_META,
  ORDER_STATUS_META,
  STATUS_REQUIRING_DOC_CHECK,
} from "@/lib/constants";
import { showApiErrorToast } from "@/lib/errors";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { showGlobalToast } from "@/app/providers";
import type {
  ExportOrderStatus,
  KanbanBoardDto,
  KanbanCardDto,
  KanbanColumnDto,
} from "@/types/api";

const COL_PREFIX = "col:";
const toColId = (status: ExportOrderStatus) => `${COL_PREFIX}${status}`;
const isColId = (id: string) => id.startsWith(COL_PREFIX);

const emptySubscribe = () => () => {};

const kanbanCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return closestCorners(args);
};

function resolveDropTarget(
  columns: KanbanColumnDto[],
  overId: string,
  activeCardId: string,
): { targetStatus: ExportOrderStatus; targetIndex: number } | null {
  if (isColId(overId)) {
    const targetStatus = overId.replace(COL_PREFIX, "") as ExportOrderStatus;
    const targetCol = columns.find((c) => c.status === targetStatus);
    if (!targetCol) return null;
    const countWithoutActive = targetCol.cards.filter(
      (c) => c.id !== activeCardId,
    ).length;
    return { targetStatus, targetIndex: countWithoutActive };
  }

  for (const col of columns) {
    const idx = col.cards.findIndex((c) => c.id === overId);
    if (idx !== -1) {
      return { targetStatus: col.status, targetIndex: idx };
    }
  }
  return null;
}

function applyOptimisticMove(
  board: KanbanBoardDto,
  cardId: string,
  targetStatus: ExportOrderStatus,
  targetIndex: number,
): KanbanBoardDto {
  const columns = board.columns.map((c) => ({ ...c, cards: [...c.cards] }));

  let movingCard: KanbanCardDto | null = null;
  let sourceColIndex = -1;
  let sourceCardIndex = -1;

  for (let ci = 0; ci < columns.length; ci++) {
    const idx = columns[ci].cards.findIndex((c) => c.id === cardId);
    if (idx !== -1) {
      sourceColIndex = ci;
      sourceCardIndex = idx;
      movingCard = columns[ci].cards[idx];
      break;
    }
  }
  if (!movingCard) return board;

  const targetColIndex = columns.findIndex((c) => c.status === targetStatus);
  if (targetColIndex === -1) return board;

  if (sourceColIndex === targetColIndex) {
    columns[sourceColIndex].cards = arrayMove(
      columns[sourceColIndex].cards,
      sourceCardIndex,
      targetIndex,
    ).map((c, i) => ({ ...c, kanbanOrder: i }));
  } else {
    columns[sourceColIndex].cards.splice(sourceCardIndex, 1);
    columns[sourceColIndex].cards = columns[sourceColIndex].cards.map(
      (c, i) => ({ ...c, kanbanOrder: i }),
    );
    columns[sourceColIndex].count = columns[sourceColIndex].cards.length;

    const clamped = Math.max(
      0,
      Math.min(targetIndex, columns[targetColIndex].cards.length),
    );
    columns[targetColIndex].cards.splice(clamped, 0, {
      ...movingCard,
      status: targetStatus,
    });
    columns[targetColIndex].cards = columns[targetColIndex].cards.map(
      (c, i) => ({ ...c, kanbanOrder: i }),
    );
    columns[targetColIndex].count = columns[targetColIndex].cards.length;
  }

  return { columns };
}

export interface ExportKanbanBoardProps {
  initialBoard: KanbanBoardDto;
  canMove: boolean;
  onBoardSynced?: (board: KanbanBoardDto) => void;
  onOpenOrder: (orderId: string) => void;
}

export function ExportKanbanBoard({
  initialBoard,
  canMove,
  onBoardSynced,
  onOpenOrder,
}: ExportKanbanBoardProps) {
  const [optimisticBoard, setOptimisticBoard] = useState<KanbanBoardDto | null>(
    null,
  );
  const [activeCard, setActiveCard] = useState<KanbanCardDto | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const board = optimisticBoard ?? initialBoard;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    const card =
      board.columns.flatMap((c) => c.cards).find((c) => c.id === id) ?? null;
    setActiveCard(card);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveCard(null);
    const { active, over } = event;
    if (!over || !canMove || isSaving) return;

    const cardId = String(active.id);
    const overId = String(over.id);
    if (cardId === overId) return;

    const sourceCol = board.columns.find((c) =>
      c.cards.some((card) => card.id === cardId),
    );
    const sourceIndex = sourceCol?.cards.findIndex((c) => c.id === cardId) ?? -1;
    const drop = resolveDropTarget(board.columns, overId, cardId);
    if (!drop || !sourceCol) return;

    if (
      drop.targetStatus === sourceCol.status &&
      drop.targetIndex === sourceIndex
    ) {
      return;
    }

    setOptimisticBoard(
      applyOptimisticMove(board, cardId, drop.targetStatus, drop.targetIndex),
    );
    setIsSaving(true);

    try {
      const updatedBoard = await moveKanbanOrder(cardId, {
        targetStatus: drop.targetStatus,
        targetIndex: drop.targetIndex,
      });

      onBoardSynced?.(updatedBoard);
      setOptimisticBoard(null);

      // Check missing docs warning on target statuses
      if (STATUS_REQUIRING_DOC_CHECK.includes(drop.targetStatus)) {
        const movedCard = updatedBoard.columns
          .flatMap((c) => c.cards)
          .find((c) => c.id === cardId);
        if (movedCard?.hasMissingDocuments) {
          showGlobalToast({
            severity: "warn",
            summary: "Eksik Evrak Uyarısı",
            detail: `${movedCard.orderNumber} siparişi "${ORDER_STATUS_META[drop.targetStatus].label}" aşamasına alındı ancak eksik evrak bulunuyor. Detay ekranından kontrol edebilirsiniz.`,
            life: 5500,
          });
        }
      }
    } catch (error) {
      setOptimisticBoard(null);
      showApiErrorToast(error, "Kanban Taşıma Hatası");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={kanbanCollisionDetection}
      onDragStart={handleDragStart}
      onDragCancel={() => setActiveCard(null)}
      onDragEnd={(e) => void handleDragEnd(e)}
    >
      <div className="flex gap-3.5 overflow-x-auto pb-4">
        {board.columns.map((col) => (
          <KanbanColumn
            key={col.status}
            column={col}
            canMove={canMove && !isSaving}
            onOpenOrder={onOpenOrder}
          />
        ))}
      </div>

      {isClient
        ? createPortal(
            <DragOverlay
              zIndex={1000}
              dropAnimation={{
                duration: 180,
                easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
              }}
            >
              {activeCard ? (
                <KanbanCardView card={activeCard} isDragging />
              ) : null}
            </DragOverlay>,
            document.body,
          )
        : null}
    </DndContext>
  );
}

function KanbanColumn({
  column,
  canMove,
  onOpenOrder,
}: {
  column: KanbanColumnDto;
  canMove: boolean;
  onOpenOrder: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: toColId(column.status) });
  const meta = ORDER_STATUS_META[column.status];

  return (
    <div
      ref={setNodeRef}
      className={`flex w-[290px] shrink-0 flex-col rounded-xl border border-t-4 bg-slate-100/80 p-3 transition-colors ${meta?.accentClass ?? ""} ${
        isOver
          ? "border-blue-400 bg-blue-50/70 ring-2 ring-blue-300"
          : "border-slate-200"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-0.5">
        <h3 className="m-0 truncate text-xs font-semibold uppercase tracking-wide text-slate-700">
          {column.title}
        </h3>
        <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
          {column.count}
        </span>
      </div>

      <SortableContext
        items={column.cards.map((c) => c.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[160px] flex-1 flex-col gap-2.5">
          {column.cards.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 py-6 text-center text-[11px] text-slate-400">
              Kart yok
            </div>
          ) : (
            column.cards.map((card) => (
              <SortableKanbanCard
                key={card.id}
                card={card}
                disabled={!canMove}
                onClick={() => onOpenOrder(card.id)}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function SortableKanbanCard({
  card,
  disabled,
  onClick,
}: {
  card: KanbanCardDto;
  disabled: boolean;
  onClick: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
      }}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={
        disabled
          ? "cursor-pointer"
          : "cursor-grab select-none touch-none active:cursor-grabbing"
      }
    >
      <KanbanCardView card={card} />
    </div>
  );
}

function KanbanCardView({
  card,
  isDragging = false,
}: {
  card: KanbanCardDto;
  isDragging?: boolean;
}) {
  const priority = ORDER_PRIORITY_META[card.priority];

  return (
    <div
      className={`rounded-lg border bg-white p-3 transition-shadow ${
        isDragging
          ? "cursor-grabbing select-none border-blue-400 shadow-xl ring-2 ring-blue-500/40"
          : "border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-sm"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold text-blue-700">
          {card.orderNumber}
        </span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${priority?.pillClass ?? ""}`}
        >
          {priority?.label ?? card.priority}
        </span>
      </div>

      <p className="m-0 mt-1.5 truncate text-xs font-semibold text-slate-800">
        {card.customerName}
      </p>
      <p className="m-0 mt-0.5 text-[11px] text-slate-400">
        Ülke: <strong className="text-slate-600">{card.countryCode}</strong>
        {card.deliveryDeadline ? (
          <> · Termin: {formatDate(card.deliveryDeadline)}</>
        ) : null}
      </p>

      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
        <span className="text-xs font-semibold text-slate-900 tabular-nums">
          {formatCurrency(card.totalAmount, card.currency, 0)}
        </span>

        <div className="flex items-center gap-1.5">
          {card.noteCount > 0 ? (
            <span
              className="inline-flex items-center gap-0.5 text-[10px] text-slate-400"
              title={`${card.noteCount} not`}
            >
              <i className="pi pi-comment text-[10px]" />
              {card.noteCount}
            </span>
          ) : null}
          {card.hasMissingDocuments ? (
            <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              <i className="pi pi-exclamation-triangle text-[9px]" />
              Eksik Evrak
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

