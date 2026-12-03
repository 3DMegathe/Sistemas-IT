"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { isDemoMode } from "@/lib/config";
import {
  getDemoFile,
  loadDemoData,
  resetDemoData,
  saveDemoData,
  saveDemoFile,
} from "@/lib/demo-store";
import { createClient } from "@/lib/supabase/client";
import type { DataShape, TableName } from "@/lib/types";
import { uid } from "@/lib/utils";
import { useSession } from "./session-provider";

export type RowFor<K extends TableName> = DataShape[K][number];

interface DataContextValue {
  data: DataShape;
  ready: boolean;
  error: string | null;
  mode: "demo" | "supabase";
  refresh: () => Promise<void>;
  create: <K extends TableName>(table: K, values: Partial<RowFor<K>>) => Promise<RowFor<K>>;
  update: <K extends TableName>(table: K, id: string, patch: Partial<RowFor<K>>) => Promise<void>;
  remove: <K extends TableName>(table: K, id: string) => Promise<void>;
  logAudit: (
    action: string,
    module: string,
    entity: string,
    entityId?: string | null,
    detail?: string
  ) => Promise<void>;
  resetDemo: () => void;
  getFile: (id: string) => string | null;
  saveFile: (id: string, dataUrl: string) => boolean;
}

const emptyData: DataShape = {
  employees: [],
  companies: [],
  sectors: [],
  professionals: [],
  institutions: [],
  art_providers: [],
  medical_records: [],
  medical_record_versions: [],
  medical_leaves: [],
  appointments: [],
  art_cases: [],
  documents: [],
  alerts: [],
  audit_logs: [],
  profiles: [],
  notification_settings: [],
  hr_notes: [],
  catalogs: [],
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const [data, setData] = useState<DataShape>(emptyData);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    if (isDemoMode) {
      setData(loadDemoData());
      setReady(true);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setError("Supabase no está configurado.");
      setReady(true);
      return;
    }

    const tables = Object.keys(emptyData) as TableName[];
    const results = await Promise.all(
      tables.map(async (table) => {
        const { data: rows, error: tableError } = await supabase.from(table).select("*");
        return { table, rows: rows ?? [], error: tableError };
      })
    );

    const next: DataShape = { ...emptyData };
    const messages: string[] = [];
    for (const result of results) {
      if (result.error) {
        messages.push(`${result.table}: ${result.error.message}`);
        continue;
      }
      // Each table is homogeneous; the cast keeps the generic merge in one place.
      (next as unknown as Record<string, unknown[]>)[result.table] = result.rows;
    }
    setData(next);
    setError(messages.length > 0 ? messages.join(" · ") : null);
    setReady(true);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = useCallback(
    async <K extends TableName>(table: K, values: Partial<RowFor<K>>): Promise<RowFor<K>> => {
      const timestamp = new Date().toISOString();
      if (isDemoMode) {
        const row = {
          id: uid(),
          created_at: timestamp,
          updated_at: null,
          deleted_at: null,
          ...values,
        } as RowFor<K>;
        setData((previous) => {
          const next = {
            ...previous,
            [table]: [row, ...(previous[table] as RowFor<K>[])],
          } as DataShape;
          saveDemoData(next);
          return next;
        });
        return row;
      }

      const supabase = createClient();
      if (!supabase) throw new Error("Supabase no está configurado.");
      const payload = { created_at: timestamp, ...values } as Record<string, unknown>;
      const { data: inserted, error: insertError } = await supabase
        .from(table)
        .insert(payload)
        .select("*")
        .single();
      if (insertError) throw new Error(insertError.message);
      const row = inserted as RowFor<K>;
      setData((previous) => ({
        ...previous,
        [table]: [row, ...(previous[table] as RowFor<K>[])],
      }));
      return row;
    },
    []
  );

  const update = useCallback(
    async <K extends TableName>(table: K, id: string, patch: Partial<RowFor<K>>) => {
      const timestamp = new Date().toISOString();
      if (isDemoMode) {
        setData((previous) => {
          const rows = (previous[table] as RowFor<K>[]).map((row) =>
            (row as { id: string }).id === id
              ? ({ ...row, ...patch, updated_at: timestamp } as RowFor<K>)
              : row
          );
          const next = { ...previous, [table]: rows } as DataShape;
          saveDemoData(next);
          return next;
        });
        return;
      }

      const supabase = createClient();
      if (!supabase) throw new Error("Supabase no está configurado.");
      const { error: updateError } = await supabase
        .from(table)
        .update({ ...patch, updated_at: timestamp })
        .eq("id", id);
      if (updateError) throw new Error(updateError.message);
      setData((previous) => ({
        ...previous,
        [table]: (previous[table] as RowFor<K>[]).map((row) =>
          (row as { id: string }).id === id
            ? ({ ...row, ...patch, updated_at: timestamp } as RowFor<K>)
            : row
        ),
      }));
    },
    []
  );

  const remove = useCallback(
    async <K extends TableName>(table: K, id: string) => {
      const timestamp = new Date().toISOString();
      if (isDemoMode) {
        setData((previous) => {
          const rows = (previous[table] as RowFor<K>[]).map((row) =>
            (row as { id: string }).id === id
              ? ({ ...row, deleted_at: timestamp } as RowFor<K>)
              : row
          );
          const next = { ...previous, [table]: rows } as DataShape;
          saveDemoData(next);
          return next;
        });
        return;
      }

      const supabase = createClient();
      if (!supabase) throw new Error("Supabase no está configurado.");
      const { error: deleteError } = await supabase
        .from(table)
        .update({ deleted_at: timestamp })
        .eq("id", id);
      if (deleteError) throw new Error(deleteError.message);
      setData((previous) => ({
        ...previous,
        [table]: (previous[table] as RowFor<K>[]).map((row) =>
          (row as { id: string }).id === id
            ? ({ ...row, deleted_at: timestamp } as RowFor<K>)
            : row
        ),
      }));
    },
    []
  );

  const logAudit = useCallback(
    async (
      action: string,
      module: string,
      entity: string,
      entityId?: string | null,
      detail?: string
    ) => {
      try {
        await create("audit_logs", {
          user_id: user?.id ?? null,
          user_email: user?.email ?? "sistema",
          action,
          module,
          entity,
          entity_id: entityId ?? null,
          detail: detail ?? null,
        } as Partial<RowFor<"audit_logs">>);
      } catch (auditError) {
        console.error("No se pudo registrar la auditoría", auditError);
      }
    },
    [create, user]
  );

  const resetDemo = useCallback(() => {
    if (!isDemoMode) return;
    setData(resetDemoData());
  }, []);

  const value = useMemo<DataContextValue>(
    () => ({
      data,
      ready,
      error,
      mode: isDemoMode ? "demo" : "supabase",
      refresh,
      create,
      update,
      remove,
      logAudit,
      resetDemo,
      getFile: getDemoFile,
      saveFile: saveDemoFile,
    }),
    [data, ready, error, refresh, create, update, remove, logAudit, resetDemo]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error("useData debe usarse dentro de DataProvider");
  return context;
}
