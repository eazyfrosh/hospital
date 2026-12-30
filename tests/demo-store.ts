import { State, seed, Failure } from "../lib/engine";
import type { Store } from "../lib/api";
interface Statement {
  bind(...args: (string | number)[]): Statement;
  first(): Promise<{ revision: number; data: string } | null>;
  run(): Promise<{ meta: { changes: number } }>;
}
interface DB {
  prepare(sql: string): Statement;
}
export function storage(db: DB): Store {
  return async (fn) => {
    for (let attempt = 0; attempt < 6; attempt++) {
      const old = await db
        .prepare("SELECT revision,data FROM hospital WHERE id=1")
        .first();
      const state: State = old ? JSON.parse(old.data) : seed(true),
        result = fn(state),
        data = JSON.stringify(state);
      if (data === old?.data) return result;
      const update = old
        ? db
            .prepare(
              "UPDATE hospital SET revision=revision+1,data=? WHERE id=1 AND revision=?",
            )
            .bind(data, old.revision)
        : db
            .prepare(
              "INSERT OR IGNORE INTO hospital (id,revision,data) VALUES (1,1,?)",
            )
            .bind(data);
      if ((await update.run()).meta.changes === 1) return result;
    }
    throw new Failure("Another change just arrived. Please retry.", 409);
  };
}
