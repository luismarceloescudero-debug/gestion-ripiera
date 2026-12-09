import { afterAll } from "vitest";
import { cerrarTodas } from "./db/helpers";

afterAll(async () => { await cerrarTodas(); });
