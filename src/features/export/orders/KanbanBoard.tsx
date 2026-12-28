"use client";

import { useRef, useState, useSyncExternalStore } from "react";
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
  CurrencyType,
  ExportOrderStatus,
  KanbanBoardDto,
  KanbanCardDto,
  KanbanColumnDto,
} from "@/types/api";

const COL_PREFIX = "col:";
const toColId = (status: ExportOrderStatus) => `${COL_PREFIX}${status}`;
const isColId = (id: string) => id.startsWith(COL_PREFIX);

const emptySubscribe = () => () => {};

interface StageMeta {
  icon: string;
  iconClass: string;
  dotClass: string;
}

const STAGE_META: Record<ExportOrderStatus, StageMeta> = {
  Quote: {
    icon: "pi pi-file-edit",
    iconClass: "bg-sky-50 text-sky-600",
    dotClass: "bg-sky-500",
  },
  ConfirmedOrder: {
    icon: "pi pi-verified",
    iconClass: "bg-blue-50 text-blue-600",
    dotClass: "bg-blue-600",
  },
  InProductionOrWarehouse: {
    icon: "pi pi-box",
    iconClass: "bg-indigo-50 text-indigo-600",
    dotClass: "bg-indigo-500",
  },
  DocumentsReady: {
    icon: "pi pi-folder-open",
    iconClass: "bg-teal-50 text-teal-600",
    dotClass: "bg-teal-500",
  },
  InCustoms: {
    icon: "pi pi-building",
    iconClass: "bg-amber-50 text-amber-600",
    dotClass: "bg-amber-500",
  },
  InTransit: {
    icon: "pi pi-truck",
    iconClass: "bg-violet-50 text-violet-600",
    dotClass: "bg-violet-500",
  },
  AwaitingPayment: {
    icon: "pi pi-wallet",
    iconClass: "bg-orange-50 text-orange-600",
    dotClass: "bg-orange-500",
  },
  Closed: {
    icon: "pi pi-check-circle",
    iconClass: "bg-emerald-50 text-emerald-600",
    dotClass: "bg-emerald-500",
  },
};

const FALLBACK_STAGE_META: StageMeta = {
  icon: "pi pi-circle",
  iconClass: "bg-slate-100 text-slate-500",
  dotClass: "bg-slate-400",
};

const kanbanCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    return pointerCollisions;
  }
  return closestCorners(args);
};

function getColumnCurrencyTotals(
  cards: KanbanCardDto[],
): Array<{ currency: CurrencyType; total: number }> {
  const totals = new Map<CurrencyType, number>();
  for (const card of cards) {
    totals.set(card.currency, (totals.get(card.currency) ?? 0) + card.totalAmount);
  }
  return Array.from(totals.entries()).map(([currency, total]) => ({
    currency,
    total,
  }));
}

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
  const boardScrollRef = useRef<HTMLDivElement | null>(null);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const board = optimisticBoard ?? initialBoard;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const executeMove = async (
    cardId: string,
    targetStatus: ExportOrderStatus,
    targetIndex: number,
  ) => {
    if (!canMove || isSaving) return;

    setOptimisticBoard(
      applyOptimisticMove(board, cardId, targetStatus, targetIndex),
    );
    setIsSaving(true);

    try {
      const updatedBoard = await moveKanbanOrder(cardId, {
        targetStatus,
        targetIndex,
      });

      onBoardSynced?.(updatedBoard);
      setOptimisticBoard(null);

      if (STATUS_REQUIRING_DOC_CHECK.includes(targetStatus)) {
        const movedCard = updatedBoard.columns
          .flatMap((c) => c.cards)
          .find((c) => c.id === cardId);
        if (movedCard?.hasMissingDocuments) {
          showGlobalToast({
            severity: "warn",
            summary: "Eksik Evrak Uyarısı",
            detail: `${movedCard.orderNumber} siparişi "${ORDER_STATUS_META[targetStatus].label}" aşamasına alındı ancak eksik evrak bulunuyor. Detay ekranından kontrol edebilirsiniz.`,
            life: 5500,
          });
        }
      }
    } catch (error) {
      setOptimisticBoard(null);
      showApiErrorToast(error, "Sipariş Taşıma Hatası");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    const card =
      board.columns.flatMap((c) => c.cards).find((c) => c.id === id) ?? null;
    setActiveCard(card);
  };

  const handleDragEnd = (event: DragEndEvent) => {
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

    void executeMove(cardId, drop.targetStatus, drop.targetIndex);
  };

  const handleStepMove = (cardId: string, targetStatus: ExportOrderStatus) => {
    void executeMove(cardId, targetStatus, 0);
  };

  const handleScrollBy = (delta: number) => {
    boardScrollRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const handleJumpToColumn = (status: ExportOrderStatus) => {
    const colEl = boardScrollRef.current?.querySelector<HTMLElement>(
      `[data-kanban-col="${status}"]`,
    );
    colEl?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  };

  return (
    <div className="space-y-4">
      {/* Hızlı Aşama Atlama ve Kaydırma Çubuğu */}
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-2xs">
        <button
          type="button"
          onClick={() => handleScrollBy(-330)}
          aria-label="Sola kaydır"
          title="Sola kaydır"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          <i className="pi pi-chevron-left text-xs" />
        </button>

        <div className="erp-chat-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          {board.columns.map((col) => {
            const meta = STAGE_META[col.status] ?? FALLBACK_STAGE_META;
            return (
              <button
                key={col.status}
                type="button"
                onClick={() => handleJumpToColumn(col.status)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
              >
                <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                <span className="whitespace-nowrap">{col.title}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    col.count > 0
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-400"
                  }`}
                >
                  {col.count}
                </span>
              </button>
            );
          })}
        </div>

        {isSaving ? (
          <span
            role="status"
            className="hidden shrink-0 items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 sm:inline-flex"
          >
            <i className="pi pi-spin pi-spinner text-xs" />
            <span>Kaydediliyor...</span>
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => handleScrollBy(330)}
          aria-label="Sağa kaydır"
          title="Sağa kaydır"
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          <i className="pi pi-chevron-right text-xs" />
        </button>
      </div>

      {/* Kanban Sütunları */}
      <DndContext
        sensors={sensors}
        collisionDetection={kanbanCollisionDetection}
        onDragStart={handleDragStart}
        onDragCancel={() => setActiveCard(null)}
        onDragEnd={handleDragEnd}
      >
        <div
          ref={boardScrollRef}
          className="erp-chat-scroll flex items-start gap-4 overflow-x-auto pb-4"
        >
          {board.columns.map((col, idx) => {
            const prevColumn = idx > 0 ? board.columns[idx - 1] : null;
            const nextColumn =
              idx < board.columns.length - 1 ? board.columns[idx + 1] : null;

            return (
              <KanbanColumn
                key={col.status}
                column={col}
                prevColumn={prevColumn}
                nextColumn={nextColumn}
                isDraggingAny={Boolean(activeCard)}
                canMove={canMove && !isSaving}
                onOpenOrder={onOpenOrder}
                onStepMove={handleStepMove}
              />
            );
          })}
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
    </div>
  );
}

function KanbanColumn({
  column,
  prevColumn,
  nextColumn,
  isDraggingAny,
  canMove,
  onOpenOrder,
  onStepMove,
}: {
  column: KanbanColumnDto;
  prevColumn: KanbanColumnDto | null;
  nextColumn: KanbanColumnDto | null;
  isDraggingAny: boolean;
  canMove: boolean;
  onOpenOrder: (id: string) => void;
  onStepMove: (cardId: string, targetStatus: ExportOrderStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: toColId(column.status) });
  const meta = STAGE_META[column.status] ?? FALLBACK_STAGE_META;
  const totals = getColumnCurrencyTotals(column.cards);

  return (
    <div
      ref={setNodeRef}
      data-kanban-col={column.status}
      className={`flex w-[310px] shrink-0 flex-col rounded-2xl border p-3.5 transition-all ${
        isOver
          ? "border-blue-400 bg-blue-50/60 ring-2 ring-blue-300/60"
          : "border-slate-200/90 bg-[#f8fafc]"
      }`}
    >
      {/* Sütun Başlığı */}
      <div className="mb-3 space-y-1.5 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${meta.iconClass}`}
            >
              <i className={`${meta.icon} text-sm`} />
            </span>
            <h3 className="m-0 truncate text-[14.5px] font-semibold text-slate-900">
              {column.title}
            </h3>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums ${
              column.count > 0
                ? "border-slate-200 bg-white text-slate-800 shadow-2xs"
                : "border-transparent bg-slate-200/70 text-slate-500"
            }`}
          >
            {column.count}
          </span>
        </div>

        {totals.length > 0 ? (
          <p className="m-0 truncate pl-[42px] text-xs font-medium text-slate-500 tabular-nums">
            {totals
              .map((t) => formatCurrency(t.total, t.currency, 0))
              .join(" · ")}
          </p>
        ) : null}
      </div>

      {/* Kart Listesi */}
      <SortableContext
        items={column.cards.map((c) => c.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-[180px] flex-1 flex-col gap-3">
          {column.cards.length === 0 ? (
            <div
              className={`flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-8 text-center transition-colors ${
                isOver
                  ? "border-blue-400 bg-white/80 text-blue-700"
                  : isDraggingAny
                    ? "border-slate-300 bg-white/50 text-slate-500"
                    : "border-slate-200 bg-transparent text-slate-400"
              }`}
            >
              <i
                className={
                  isDraggingAny ? "pi pi-arrow-down text-sm" : "pi pi-inbox text-base"
                }
              />
              <span className="text-xs font-medium">
                {isDraggingAny
                  ? "Buraya bırakabilirsiniz"
                  : "Bu aşamada sipariş yok"}
              </span>
            </div>
          ) : (
            <>
              {column.cards.map((card) => (
                <SortableKanbanCard
                  key={card.id}
                  card={card}
                  prevColumn={prevColumn}
                  nextColumn={nextColumn}
                  disabled={!canMove}
                  onOpen={() => onOpenOrder(card.id)}
                  onStepMove={onStepMove}
                />
              ))}
              {isOver ? (
                <div className="rounded-xl border border-dashed border-blue-400 bg-blue-50/70 py-2.5 text-center text-xs font-semibold text-blue-700">
                  Bu aşamaya bırakın
                </div>
              ) : null}
            </>
          )}
        </div>
      </SortableContext>
    </div>
  );
}

function SortableKanbanCard({
  card,
  prevColumn,
  nextColumn,
  disabled,
  onOpen,
  onStepMove,
}: {
  card: KanbanCardDto;
  prevColumn: KanbanColumnDto | null;
  nextColumn: KanbanColumnDto | null;
  disabled: boolean;
  onOpen: () => void;
  onStepMove: (cardId: string, targetStatus: ExportOrderStatus) => void;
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
        opacity: isDragging ? 0.35 : 1,
      }}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      className={
        disabled
          ? "cursor-pointer"
          : "cursor-grab select-none touch-none active:cursor-grabbing"
      }
    >
      <KanbanCardView
        card={card}
        canMove={!disabled}
        prevColumn={prevColumn}
        nextColumn={nextColumn}
        onStepMove={onStepMove}
      />
    </div>
  );
}

function KanbanCardView({
  card,
  isDragging = false,
  canMove = false,
  prevColumn = null,
  nextColumn = null,
  onStepMove,
}: {
  card: KanbanCardDto;
  isDragging?: boolean;
  canMove?: boolean;
  prevColumn?: KanbanColumnDto | null;
  nextColumn?: KanbanColumnDto | null;
  onStepMove?: (cardId: string, targetStatus: ExportOrderStatus) => void;
}) {
  const priority = ORDER_PRIORITY_META[card.priority];
  const hasBadges = card.hasMissingDocuments || card.noteCount > 0;

  return (
    <div
      className={`group rounded-xl border bg-white p-4 transition-all ${
        isDragging
          ? "w-[282px] cursor-grabbing select-none border-blue-400 shadow-2xl ring-2 ring-blue-500/40"
          : "border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-blue-300 hover:shadow-[0_6px_18px_rgba(15,23,42,0.06)]"
      }`}
    >
      {/* Sipariş No & Öncelik */}
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-md bg-blue-50/80 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
          {card.orderNumber}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${priority?.pillClass ?? "bg-slate-100 text-slate-600"}`}
        >
          {priority?.label ?? card.priority}
        </span>
      </div>

      {/* Müşteri Adı */}
      <p className="m-0 mt-2.5 line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900">
        {card.customerName}
      </p>

      {/* Ülke ve Termin */}
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
          {card.countryCode}
        </span>
        {card.deliveryDeadline ? (
          <span className="inline-flex items-center gap-1 tabular-nums">
            <i className="pi pi-calendar text-[11px] text-slate-400" />
            <span>Termin: {formatDate(card.deliveryDeadline)}</span>
          </span>
        ) : null}
      </div>

      {/* Eksik Evrak / Notlar */}
      {hasBadges ? (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {card.hasMissingDocuments ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
              <i className="pi pi-exclamation-triangle text-[10px]" />
              <span>Eksik Evrak Var</span>
            </span>
          ) : null}
          {card.noteCount > 0 ? (
            <span
              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums"
              title={`${card.noteCount} not`}
            >
              <i className="pi pi-comment text-[10px] text-slate-400" />
              <span>{card.noteCount} not</span>
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Alt Çubuk: Tutar ve Tek Tıkla Taşıma Okları */}
      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="text-[15px] font-bold text-slate-950 tabular-nums">
          {formatCurrency(card.totalAmount, card.currency, 0)}
        </span>

        <div className="flex items-center gap-1">
          {canMove && !isDragging && onStepMove ? (
            <>
              {prevColumn ? (
                <button
                  type="button"
                  title={`Önceki aşamaya al: ${prevColumn.title}`}
                  aria-label={`Önceki aşamaya al: ${prevColumn.title}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStepMove(card.id, prevColumn.status);
                  }}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  <i className="pi pi-arrow-left text-[10px]" />
                </button>
              ) : null}
              {nextColumn ? (
                <button
                  type="button"
                  title={`Sonraki aşamaya al: ${nextColumn.title}`}
                  aria-label={`Sonraki aşamaya al: ${nextColumn.title}`}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onStepMove(card.id, nextColumn.status);
                  }}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  <i className="pi pi-arrow-right text-[10px]" />
                </button>
              ) : null}
            </>
          ) : (
            <i className="pi pi-angle-right text-sm text-slate-300 transition-colors group-hover:text-slate-600" />
          )}
        </div>
      </div>
    </div>
  );
}
