/**
 * Shared HTTP fetch wrapper for the Finance Assistant API.
 *
 * Base URL is read from the NEXT_PUBLIC_API_BASE_URL environment variable.
 * All requests include JSON content-type and return typed responses.
 * Errors are surfaced as plain Error instances with meaningful messages.
 */

import { scopeHeaders } from '@/lib/workspace'

const API_BASE_URL =
  (typeof window === 'undefined'
    ? process.env.API_BASE_URL
    : process.env.NEXT_PUBLIC_API_BASE_URL) ?? ''

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let body: unknown
    try {
      body = await response.json()
    } catch {
      body = undefined
    }
    const detail = (body as Record<string, unknown>)?.detail
    const message =
      typeof body === 'object' && body !== null && 'detail' in body
        ? Array.isArray(detail)
          ? (detail as Array<{ msg?: string }>).map((d) => d.msg ?? JSON.stringify(d)).join('; ')
          : String(detail)
        : `HTTP ${response.status}: ${response.statusText}`
    throw new ApiError(response.status, message, body)
  }
  return response.json() as Promise<T>
}

export async function get<T>(path: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
  // the base is relative (`/api/...`, proxied by the Next.js server) unless an absolute override is configured
  const url = new URL(`${API_BASE_URL}${path}`, typeof window === 'undefined' ? 'http://127.0.0.1' : window.location.origin)
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value))
      }
    }
  }
  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: { Accept: 'application/json', ...scopeHeaders() },
  })
  return handleResponse<T>(response)
}

export async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...scopeHeaders(),
    },
    body: JSON.stringify(body),
  })
  return handleResponse<T>(response)
}

export async function put<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...scopeHeaders(),
    },
    body: JSON.stringify(body),
  })
  return handleResponse<T>(response)
}

export async function patch<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...scopeHeaders(),
    },
    body: JSON.stringify(body),
  })
  return handleResponse<T>(response)
}

export async function del<T = { message: string }>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'DELETE',
    headers: { Accept: 'application/json', ...scopeHeaders() },
  })
  return handleResponse<T>(response)
}
