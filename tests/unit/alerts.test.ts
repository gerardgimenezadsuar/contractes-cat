import { test } from "node:test";
import assert from "node:assert/strict";
import {
  awardPublishedAt,
  catalanLocalTime,
  MAX_ITEMS,
  renderConfirmation,
  renderDigest,
  selectNews,
  type DueAlert,
  type PublicationRow,
} from "../../src/lib/alerts/digest.ts";
import { createToken, readToken } from "../../src/lib/alerts/tokens.ts";

const SITE = "https://www.contractes.cat";
const SINCE = "2026-12-01T10:00:00.000";
const UNTIL = "2026-12-02T20:00:00.000";
const NEW = "2026-12-02T09:00:00.000";

function alert(kind: DueAlert["kind"], target: string, id = "1"): DueAlert {
  return { id, subscriber_id: "s", email: "a@example.com", kind, target_id: target, target_name: target, notified_until: SINCE };
}

function award(over: PublicationRow = {}): PublicationRow {
  return {
    id_intern: "x",
    fase_publicacio: "Adjudicació",
    nom_organ: "Ajuntament",
    identificacio_adjudicatari: "B1",
    denominacio_adjudicatari: "EMPRESA SL",
    denominacio: "Neteja",
    import_adjudicacio_amb_iva: "1210",
    data_publicacio_adjudicacio: NEW,
    ...over,
  };
}

test("an award alerts both the company's and the body's followers", () => {
  const news = selectNews([alert("empresa", "B1"), alert("organisme", "Ajuntament"), alert("empresa", "B2")], [award()], UNTIL);
  assert.deepEqual(news.map((n) => n.awards.length), [1, 1, 0]);
});

test("only publications after the last notice and up to the cut-off count", () => {
  const at = (data_publicacio_adjudicacio: string) => award({ data_publicacio_adjudicacio });
  const rows = [at(SINCE), at(UNTIL), at("2026-12-02T20:00:01.000")];
  assert.equal(selectNews([alert("empresa", "B1")], rows, UNTIL)[0].awards.length, 1);
});

test("formalising an already announced award does not alert again", () => {
  const row = award({
    fase_publicacio: "Formalització",
    data_publicacio_adjudicacio: "2026-11-01T09:00:00.000",
    data_publicacio_formalitzacio: NEW,
  });
  assert.equal(selectNews([alert("empresa", "B1")], [row], UNTIL)[0].awards.length, 0);
  assert.equal(awardPublishedAt({ ...row, data_publicacio_adjudicacio: undefined }), NEW);
});

test("lots without a winner are not awards", () => {
  assert.equal(awardPublishedAt(award({ identificacio_adjudicatari: undefined })), null);
});

test("tenders: one per publication, open ones only, for bodies only", () => {
  const tender = (url: string, deadline: string): PublicationRow => ({
    fase_publicacio: "Anunci de licitació",
    nom_organ: "Ajuntament",
    data_publicacio_anunci: NEW,
    termini_presentacio_ofertes: deadline,
    enllac_publicacio: { url },
  });
  const open = "2026-12-20T14:00:00.000";
  const rows = [tender("https://a", open), tender("https://a", open), tender("https://b", "2026-12-02T10:00:00.000")];
  assert.equal(selectNews([alert("organisme", "Ajuntament")], rows, UNTIL)[0].tenders.length, 1);
});

test("the digest escapes names, caps the list and links to unsubscribe", () => {
  const rows = Array.from({ length: MAX_ITEMS + 5 }, () => award({ denominacio: "<script>x</script>" }));
  const news = selectNews([alert("empresa", "B1")], rows, UNTIL);
  const email = renderDigest(news, SITE, `${SITE}/alertes/gestiona?t=T`);
  assert.equal(email.subject, "B1: 15 novetats");
  assert.ok(!email.html.includes("<script>"));
  assert.equal(email.html.split("&lt;script&gt;").length - 1, MAX_ITEMS);
  assert.ok(email.html.includes("I 5 altres més"));
  assert.ok(email.html.includes("/alertes/gestiona?t=T") && email.text.includes("/alertes/gestiona?t=T"));
});

test("the confirmation names the target and carries the link", () => {
  const email = renderConfirmation("organisme", "Ajuntament & Co", "https://x/c?t=1");
  assert.ok(email.html.includes("Ajuntament &amp; Co"));
  assert.ok(email.text.includes("https://x/c?t=1"));
});

test("dates are compared in Catalan local time", () => {
  assert.equal(catalanLocalTime(new Date("2026-12-29T09:00:00Z")), "2026-12-29T10:00:00.000");
  assert.equal(catalanLocalTime(new Date("2026-07-01T22:30:00Z")), "2026-07-02T00:30:00.000");
});

test("tokens only work untouched and for their own purpose", () => {
  const id = "1b7f97f9-aa5c-40f2-8fe6-da680f93d9f4";
  const token = createToken("secret", "confirm", id);
  assert.equal(readToken("secret", "confirm", token), id);
  assert.equal(readToken("secret", "manage", token), null);
  assert.equal(readToken("other", "confirm", token), null);
  assert.equal(readToken("secret", "confirm", token.replace("1b7f", "1b7e")), null);
  assert.equal(readToken("secret", "confirm", undefined), null);
});
