// dialog/dialog.js
//
// Runs inside the customize dialog's webview. Renders one row per toolbar
// entry and handles reordering (dragging a row by its handle, the arrow buttons, Alt+Up /
// Alt+Down) and visibility (checkbox). Pinned rows (the customize button) are
// listed last and can't be moved or hidden. After every change the hidden
// "state" field is updated; the plugin reads that field when the user clicks
// Save.

(function () {
	function init(root) {
		var data;
		try {
			data = JSON.parse(root.getAttribute('data-state'));
		} catch (error) {
			return;
		}
		if (!data || !Array.isArray(data.rows)) return;

		var rows = data.rows.slice();
		var defaults = Array.isArray(data.defaults) ? data.defaults : rows;
		var pinned = Array.isArray(data.pinned) ? data.pinned : [];
		var list = root.querySelector('.tc-list');
		var field = root.querySelector('input[name="state"]');
		var dragKey = null;

		function sync() {
			field.value = JSON.stringify(rows.map(function (row) {
				return { key: row.key, visible: row.visible };
			}));
		}

		function indexOfKey(key) {
			for (var i = 0; i < rows.length; i++) {
				if (rows[i].key === key) return i;
			}
			return -1;
		}

		function move(from, to, focusSelector) {
			if (from < 0 || to < 0 || to >= rows.length || from === to) return;
			var row = rows.splice(from, 1)[0];
			rows.splice(to, 0, row);
			render(row.key, focusSelector);
		}

		function button(className, title, iconClass, dir) {
			var el = document.createElement('button');
			el.type = 'button';
			el.className = className;
			el.title = title;
			el.setAttribute('aria-label', title);
			el.setAttribute('data-dir', String(dir));
			var icon = document.createElement('i');
			icon.className = iconClass;
			el.appendChild(icon);
			return el;
		}

		function renderRow(row, index, isPinned) {
			var li = document.createElement('li');
			li.className = 'tc-row' + (row.kind === 'separator' ? ' tc-sep' : '') + (row.visible ? '' : ' tc-off')
				+ (isPinned ? ' tc-pinned' : '');
			if (isPinned) {
				li.title = 'Always shown as the last button';
			} else {
				li.setAttribute('data-key', row.key);
			}

			// Only the handle starts a drag, so clicks on the rest of the row
			// (checkbox, label, arrows) never move it by accident.
			var grip = document.createElement('span');
			grip.className = isPinned ? 'tc-grip fas fa-thumbtack' : 'tc-grip fas fa-grip-lines';
			grip.setAttribute('aria-hidden', 'true');
			if (!isPinned) {
				grip.draggable = true;
				grip.title = 'Drag to move';
			}
			li.appendChild(grip);

			var check = document.createElement('input');
			check.type = 'checkbox';
			check.className = 'tc-check';
			check.checked = isPinned || !!row.visible;
			check.disabled = isPinned;
			check.setAttribute('aria-label', 'Show ' + row.label);
			li.appendChild(check);

			var preview = document.createElement('span');
			preview.className = 'tc-preview ' + (row.icon || '');
			preview.setAttribute('aria-hidden', 'true');
			li.appendChild(preview);

			var label = document.createElement('span');
			label.className = 'tc-label';
			label.textContent = row.label;
			li.appendChild(label);

			if (isPinned) return li; // no arrows: the position is fixed

			var up = button('tc-move', 'Move up', 'fas fa-chevron-up', -1);
			up.disabled = index === 0;
			li.appendChild(up);
			var down = button('tc-move', 'Move down', 'fas fa-chevron-down', 1);
			down.disabled = index === rows.length - 1;
			li.appendChild(down);

			return li;
		}

		function render(focusKey, focusSelector) {
			list.textContent = '';
			rows.forEach(function (row, index) {
				list.appendChild(renderRow(row, index, false));
			});
			pinned.forEach(function (row) {
				list.appendChild(renderRow(row, -1, true));
			});
			sync();

			if (focusKey) {
				var li = list.querySelector('li[data-key="' + focusKey + '"]');
				var target = li && (li.querySelector(focusSelector || '.tc-check'));
				if (target && target.disabled) target = li.querySelector('.tc-move:not(:disabled)') || li.querySelector('.tc-check');
				if (target) target.focus();
			}
		}

		function rowOf(element) {
			while (element && element !== list) {
				if (element.tagName === 'LI') return element.hasAttribute('data-key') ? element : null;
				element = element.parentNode;
			}
			return null;
		}

		list.addEventListener('change', function (event) {
			var li = rowOf(event.target);
			if (!li || !event.target.classList.contains('tc-check')) return;
			var row = rows[indexOfKey(li.getAttribute('data-key'))];
			row.visible = event.target.checked;
			li.classList.toggle('tc-off', !row.visible);
			sync();
		});

		list.addEventListener('click', function (event) {
			var target = event.target.closest ? event.target.closest('.tc-move') : null;
			if (!target || target.disabled) return;
			var li = rowOf(target);
			var from = indexOfKey(li.getAttribute('data-key'));
			var dir = Number(target.getAttribute('data-dir'));
			move(from, from + dir, '.tc-move[data-dir="' + dir + '"]');
		});

		list.addEventListener('keydown', function (event) {
			if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
			var li = rowOf(event.target);
			if (!li) return;
			event.preventDefault();
			var from = indexOfKey(li.getAttribute('data-key'));
			move(from, from + (event.key === 'ArrowUp' ? -1 : 1), '.tc-check');
		});

		function clearDropMarks() {
			var marked = list.querySelectorAll('.tc-drop-before, .tc-drop-after');
			for (var i = 0; i < marked.length; i++) marked[i].classList.remove('tc-drop-before', 'tc-drop-after');
		}

		function dropAfter(li, event) {
			var box = li.getBoundingClientRect();
			return event.clientY > box.top + box.height / 2;
		}

		list.addEventListener('dragstart', function (event) {
			var li = rowOf(event.target);
			if (!li || !event.target.classList || !event.target.classList.contains('tc-grip')) {
				event.preventDefault();
				return;
			}
			dragKey = li.getAttribute('data-key');
			li.classList.add('tc-dragging');
			event.dataTransfer.effectAllowed = 'move';
			event.dataTransfer.setData('text/plain', dragKey);
			// Show the whole row while dragging, not just the handle.
			if (event.dataTransfer.setDragImage) event.dataTransfer.setDragImage(li, 12, li.offsetHeight / 2);
		});

		list.addEventListener('dragover', function (event) {
			var li = rowOf(event.target);
			if (!dragKey || !li) return;
			event.preventDefault();
			event.dataTransfer.dropEffect = 'move';
			clearDropMarks();
			if (li.getAttribute('data-key') !== dragKey) {
				li.classList.add(dropAfter(li, event) ? 'tc-drop-after' : 'tc-drop-before');
			}
		});

		list.addEventListener('drop', function (event) {
			var li = rowOf(event.target);
			if (!dragKey || !li) return;
			event.preventDefault();
			var from = indexOfKey(dragKey);
			var to = indexOfKey(li.getAttribute('data-key'));
			if (dropAfter(li, event)) to++;
			if (to > from) to--;
			clearDropMarks();
			move(from, to);
		});

		list.addEventListener('dragend', function () {
			dragKey = null;
			clearDropMarks();
			var dragging = list.querySelector('.tc-dragging');
			if (dragging) dragging.classList.remove('tc-dragging');
		});

		root.querySelector('[data-action="reset"]').addEventListener('click', function () {
			rows = defaults.map(function (row) {
				return { key: row.key, kind: row.kind, icon: row.icon, label: row.label, visible: true };
			});
			render();
		});

		render();
	}

	// The dialog HTML may arrive after this script has run, and is replaced
	// each time the dialog opens, so initialise whenever a fresh form appears.
	function tryInit() {
		var root = document.getElementById('tc-root');
		if (root && !root.getAttribute('data-ready')) {
			root.setAttribute('data-ready', '1');
			init(root);
		}
	}

	tryInit();
	new MutationObserver(tryInit).observe(document.documentElement, { childList: true, subtree: true });
})();
