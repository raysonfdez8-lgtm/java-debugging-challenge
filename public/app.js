const $ = id => document.getElementById(id);
let student = null, programs = [], done = {}, current = 1;
const drafts = {}; // unsaved edits per program

try { student = JSON.parse(localStorage.getItem('jdc_student')); } catch (e) {}

async function api(url, opts) {
  const r = await fetch(url, opts);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

$('startBtn').onclick = async () => {
  $('regMsg').textContent = '';
  try {
    student = await api('/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: $('name').value, regNo: $('regno').value })
    });
    localStorage.setItem('jdc_student', JSON.stringify(student));
    begin();
  } catch (e) { $('regMsg').textContent = e.message; }
};

async function begin() {
  $('register').hidden = true; $('work').hidden = false;
  $('who').textContent = student.name + ' (' + student.reg_no + ')';
  programs = await api('/api/programs');
  const prog = await api('/api/progress/' + student.id).catch(() => []);
  prog.forEach(p => { if (p.completed) done[p.program_id] = true; if (p.code) drafts[p.program_id] = p.code; });
  renderTabs(); select(current);
}

function renderTabs() {
  $('tabs').innerHTML = '';
  programs.forEach(p => {
    const b = document.createElement('button');
    b.className = 'tab' + (p.id === current ? ' active' : '') + (done[p.id] ? ' done' : '');
    b.textContent = 'Program ' + p.id;
    b.onclick = () => { saveDraft(); select(p.id); };
    $('tabs').appendChild(b);
  });
  const n = Object.keys(done).length;
  $('progText').textContent = n + ' of ' + programs.length + ' completed';
  $('progBar').style.width = (n / programs.length * 100) + '%';
}

function saveDraft() { if (programs.length) drafts[current] = $('code').value; }

function select(id) {
  current = id;
  const p = programs.find(x => x.id === id);
  $('pTitle').textContent = 'Program ' + p.id + ': ' + p.title;
  $('pDesc').textContent = p.description;
  $('code').value = drafts[id] || p.code;
  $('output').textContent = ''; $('output').className = 'out';
  $('result').textContent = done[id] ? 'Completed. You can still edit and run again.' : '';
  $('result').className = 'msg' + (done[id] ? ' ok' : '');
  renderTabs();
}

$('resetBtn').onclick = () => {
  if (!confirm('Replace your code with the original broken program?')) return;
  const p = programs.find(x => x.id === current);
  $('code').value = p.code; drafts[current] = p.code;
};

// Tab key inserts spaces
$('code').addEventListener('keydown', e => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const t = e.target, s = t.selectionStart;
    t.value = t.value.slice(0, s) + '    ' + t.value.slice(t.selectionEnd);
    t.selectionStart = t.selectionEnd = s + 4;
  }
});

$('runBtn').onclick = async () => {
  saveDraft();
  const btn = $('runBtn'); btn.disabled = true; btn.textContent = 'Running...';
  $('result').textContent = 'Compiling and running your code...'; $('result').className = 'msg';
  try {
    const r = await api('/api/run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: student.id, programId: current, code: $('code').value })
    });
    const hasErr = !!r.error;
    $('output').className = 'out' + (hasErr ? ' error' : '');
    $('output').textContent = (r.output || '') + (hasErr ? (r.output ? '\n' : '') + r.error : '') || '(no output)';
    if (r.correct) {
      done[current] = true; renderTabs();
      $('result').textContent = 'Correct! Program ' + current + ' is complete.'; $('result').className = 'msg ok';
    } else if (hasErr) {
      $('result').textContent = 'Your code has an error. Read the message below and try again.'; $('result').className = 'msg err';
    } else {
      $('result').textContent = 'The code ran, but the output is not what the program should print. Check the logic.'; $('result').className = 'msg err';
    }
  } catch (e) { $('result').textContent = e.message; $('result').className = 'msg err'; }
  btn.disabled = false; btn.textContent = 'Run code';
};

if (student && student.id) begin();
