import chatgptAdapter from './chatgpt.js';
import geminiAdapter from './gemini.js';
import deepseekAdapter from './deepseek.js';
import doubaoAdapter from './doubao.js';

const adapters = [chatgptAdapter, geminiAdapter, deepseekAdapter, doubaoAdapter];

export function getAdapter() {
  return adapters.find(adapter => adapter.matchPattern.test(window.location.href)) || null;
}

export function getAllAdapters() {
  return adapters;
}

export default adapters;
