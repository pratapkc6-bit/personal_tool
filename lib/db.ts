import {PrismaClient} from "@prisma/client";
const shared = globalThis as unknown as {zoroDb?:PrismaClient};
export const db=shared.zoroDb ?? new PrismaClient();
if(process.env.NODE_ENV!=="production")shared.zoroDb=db;
