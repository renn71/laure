import { getRationReport } from "../services/ration.service.js";
import type { FastifyRequest, FastifyReply } from "fastify";
import { assertTenant } from "../../../core/route-authz.js";
import * as foodService from "../services/food.service.js";
import {
  listBagsQuerySchema,
  updateBagSchema,
  addConsumptionSchema,
  listConsumptionsQuerySchema,
} from "../schemas/food.schema.js";

export async function listBagsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const query = listBagsQuerySchema.parse(request.query);
  return reply.send(await foodService.listBags(farmId, query));
}

export async function getBagHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, bagId } = request.params as { farmId: string; bagId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return reply.send(await foodService.getBag(farmId, bagId));
}

export async function updateBagHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, bagId } = request.params as { farmId: string; bagId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const data = updateBagSchema.parse(request.body);
  return reply.send(await foodService.updateBag(farmId, bagId, data, request.claims!.sub));
}

export async function addConsumptionHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId, bagId } = request.params as { farmId: string; bagId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const data = addConsumptionSchema.parse(request.body);
  return reply.code(201).send(await foodService.addConsumption(farmId, bagId, request.claims!.sub, data));
}

export async function listConsumptionsHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  const query = listConsumptionsQuerySchema.parse(request.query);
  return reply.send(await foodService.listConsumptions(farmId, query));
}

export async function getStockProjectionHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return reply.send(await foodService.getStockProjection(farmId));
}

export async function getRationHandler(request: FastifyRequest, reply: FastifyReply) {
  const { farmId } = request.params as { farmId: string };
  if (!(await assertTenant(reply, request.claims!, farmId))) return;
  return reply.send(await getRationReport(farmId));
}
