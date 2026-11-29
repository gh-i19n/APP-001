/** Shared artwork follows Eventorch's semantic tokens in light and dark modes. */
export const ILLUSTRATION_COLOURS = {
  stroke: "var(--foreground)",
  base: "var(--illustration-base, var(--surface-subtle))",
  surface: "var(--surface)",
  accentSubtle: "var(--primary-subtle)",
  accentStrong: "var(--foreground-muted)",
  warning: "var(--warning)",
  error: "var(--danger)",
  info: "var(--info-blue)",
  infoSubtle: "var(--info-blue-subtle)",
  neutral: "var(--foreground-muted)",
  primary: "var(--primary)",
  primaryShade: "color-mix(in srgb, var(--primary) 72%, black)",
  primaryTint: "color-mix(in srgb, var(--primary) 82%, white)",
  border: "var(--border-subtle)",
  gold: "var(--foreground-muted)",
  goldShade: "var(--foreground)",
} as const;
export const ILLUSTRATION_STROKE = {
  stroke: ILLUSTRATION_COLOURS.stroke,
  strokeWidth: 2,
  strokeLinecap: "square",
} as const;
/*
 * Artwork adapted from GitLab SVGs (https://gitlab.com/gitlab-org/gitlab-svgs).
 *
 * Copyright (c) 2011-present GitLab Inc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
