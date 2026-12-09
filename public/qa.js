'use strict';

const element = (id) => document.getElementById(id);
const filters = document.querySelector('.filter-bar');
let cases = [];

function node(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function stat(label, value, detail) {
  const item = node('article', 'qa-stat');
  item.append(node('span', '', label), node('strong', '', value), node('small', '', detail));
  return item;
}

function renderCases(tool) {
  const filtered = tool === 'All' ? cases : cases.filter((item) => item.tool === tool);
  element('test-count').textContent = filtered.length + (filtered.length === 1 ? ' case' : ' cases');
  element('test-rows').replaceChildren(...filtered.map((item) => {
    const row = node('tr');
    const description = node('td', '', item.scenario);
    description.append(node('span', 'test-tool', item.tool));
    const result = node('td');
    const tone = item.status === 'Passed' ? '' : item.status === 'Failed' ? ' failed' : ' pending';
    result.append(node('span', 'status' + tone, item.status));
    row.append(node('td', '', item.id), description, result);
    return row;
  }));
}

function renderLatency(load) {
  const max = Math.max(5, Math.ceil(Math.max(0, ...load.map((item) => item.p95)) / 5) * 5);
  element('latency').replaceChildren(...load.map((item) => {
    const group = node('div');
    const heading = node('div', 'latency-heading');
    const track = node('div', 'latency-track');
    const fill = node('span', 'latency-fill');
    fill.style.width = (item.p95 / max) * 100 + '%';
    track.setAttribute('aria-hidden', 'true');
    track.append(fill);
    heading.append(node('span', '', item.scenario), node('span', '', item.p95 + ' ms'));
    group.append(heading, track);
    return group;
  }));
  element('axis').replaceChildren(...Array.from({length: 6}, (_, index) => node('span', '', index * max / 5 + (index === 5 ? ' ms' : ''))));
}

filters.addEventListener('click', (event) => {
  const trigger = event.target.closest('button[data-tool]');
  if (!trigger) return;
  filters.querySelectorAll('button').forEach((button) => button.setAttribute('aria-pressed', String(button === trigger)));
  renderCases(trigger.dataset.tool);
});

fetch('/api/qa').then((response) => {
  if (!response.ok) throw new Error('Evidence unavailable');
  return response.json();
}).then((evidence) => {
  const passed = evidence.scenarios.filter((test) => test.status === 'Passed').length;
  const samples = evidence.load.reduce((count, item) => count + item.samples, 0);
  const failures = evidence.load.reduce((count, item) => count + item.errors, 0);
  const stamp = evidence.selenium_timestamp.slice(0, 10);
  cases = [...evidence.scenarios, ...evidence.load,
    {id: 'CY-01', scenario: 'Reject overlapping dates', tool: 'Cypress', status: 'Spec supplied'}];
  element('stats').replaceChildren(
    stat('Selenium', passed + ' / ' + evidence.scenarios.length, stamp ? 'Run ' + stamp : 'Scenarios passed'),
    stat('JMeter samples', String(samples), failures + ' errors'),
    stat('Cypress', '1 spec', 'Overlap checked with Playwright'),
    stat('Tracked defects', '1 open', 'Unfinished booking draft resets'),
  );
  renderCases('All');
  renderLatency(evidence.load);
  element('qa-content').hidden = false;
  element('qa-loading').hidden = true;
}).catch(() => {
  element('qa-loading').textContent = 'Could not load the test evidence. Refresh to try again.';
});
