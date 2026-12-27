const assert = require("node:assert/strict");
const { test } = require("node:test");
const { lerEndereco, mesmaOrigem, podeAbrirFora } = require("../src/endereco.cjs");

test("aceita endereço com ou sem https e mantém o convite", () => {
  assert.deepEqual(lerEndereco(" empresa.exemplo.com "), { origem: "https://empresa.exemplo.com", caminho: "/" });
  assert.deepEqual(lerEndereco("https://empresa.exemplo.com/invite/abc_1-2?x=1"), { origem: "https://empresa.exemplo.com", caminho: "/invite/abc_1-2" });
  assert.deepEqual(lerEndereco("https://empresa.exemplo.com/outra"), { origem: "https://empresa.exemplo.com", caminho: "/" });
  assert.equal(lerEndereco("localhost:3100").origem, "http://localhost:3100");
});

test("recusa http fora do computador e endereços estranhos", () => {
  for (const [texto, motivo] of [["", "vazio"], ["http://empresa.exemplo.com", "https"], ["http://localhost.exemplo.com", "https"], ["file:///C:/x", "https"], ["javascript:alert(1)", "invalido"], ["https://a:b@exemplo.com", "invalido"], ["a b", "invalido"]]) {
    assert.throws(() => lerEndereco(texto), { message: motivo }, texto);
  }
});

test("compara a origem inteira e só deixa sair https e e-mail", () => {
  assert.equal(mesmaOrigem("https://a.com/x", "https://a.com"), true);
  assert.equal(mesmaOrigem("https://a.com.mal.com/", "https://a.com"), false);
  assert.equal(mesmaOrigem("https://a.com", undefined), false);
  assert.equal(podeAbrirFora("https://a.com"), true);
  for (const url of ["file:///C:/Windows/System32/calc.exe", "ms-settings:", "http://a.com", "javascript:1"]) assert.equal(podeAbrirFora(url), false, url);
});
