import { describe,expect,it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MainMenu from "../apps/client/src/menu/MainMenu";

describe("saloon main menu",()=>{
 it("retains the original logo plate with a dedicated crest and accessible heading",()=>{
  const html=renderToStaticMarkup(createElement(MainMenu));
  expect(html).toContain('src="/screens/reference/menu.webp"');
  expect(html).toContain('alt="Mindjack logo"');
  expect(html).toContain('<h1>MINDJACK</h1>');
  expect(html).toContain('mj-menu-crest');
  expect(html).not.toContain('mj-menu-hotspot');
 });
 it("keeps every original destination and only disables the tournament",()=>{
  const html=renderToStaticMarkup(createElement(MainMenu));
  for(const label of ["Your account","Settings","Play online","With friends","Pass &amp; play","Play vs computer","Tournament (coming soon)","Leaderboard","Join room","How to play"]){
   expect(html).toContain('aria-label="'+label+'"');
  }
  expect(html.match(/<button\b/g)).toHaveLength(10);
  expect(html.match(/ disabled=""/g)).toHaveLength(1);
  expect(html).toMatch(/aria-label="Tournament \(coming soon\)" disabled=""/);
  expect(html).toMatch(/data-primary="true" aria-label="Play vs computer"/);
 });
});
