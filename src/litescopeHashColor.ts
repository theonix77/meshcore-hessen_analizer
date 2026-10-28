/*
 * Direct adaptation of liteScope frontend/src/utils/colors.ts::hashColor,
 * copyright (c) 2026 riko.dev, MIT.
 * https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/utils/colors.ts
 * License: third_party/litescope/LICENSE.md
 * This is a visual grouping aid, NOT a signal-quality/routing metric.
 */
export function liteScopeHashColor(value:string):string {
  let hash=0;
  for(let i=0;i<value.length;i++)
    hash=(hash*31+value.charCodeAt(i)) & 0xffffff;
  return `hsl(${hash%360}, 65%, 55%)`;
}
