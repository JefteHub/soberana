// Faz as contas de um sósia fora da tela, para ela não travar.
importScripts('regras.js', 'sosia_conta.js');
onmessage = ({ data }) => {
  try { postMessage({ pronto: Conta.cria(data, (f) => postMessage({ feito: f })) }); }
  catch (e) { postMessage({ falha: String(e.message || e) }); }
};
