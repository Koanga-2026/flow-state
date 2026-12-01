// Pseudocode:
//   one function per flow route: list, add, update, delete
//   flows belong to an account, so each sends the signed-in user's token

import type { Flow, FlowData, FlowUpdate } from '../../models/flow'
import request from './request'

const rootUrl = '/api/v1/flows'

export function getFlows(token?: string): Promise<Flow[]> {
  return request<Flow[]>(rootUrl, 'GET', undefined, token)
}

export function addFlow(data: FlowData, token?: string): Promise<Flow> {
  return request<Flow>(rootUrl, 'POST', data, token)
}

export function updateFlow(
  id: number,
  changes: FlowUpdate,
  token?: string,
): Promise<void> {
  return request<void>(`${rootUrl}/${id}`, 'PATCH', changes, token)
}

export function deleteFlow(id: number, token?: string): Promise<void> {
  return request<void>(`${rootUrl}/${id}`, 'DELETE', undefined, token)
}
