// script.js - Полная логика игры Сапёр

(function(){
    // DOM элементы
    const boardEl = document.getElementById('board');
    const timerEl = document.getElementById('timer');
    const minesLeftEl = document.getElementById('mines-left');
    const newGameBtn = document.getElementById('new-game');
    const faceSpan = document.getElementById('face');
    const modal = document.getElementById('game-over');
    const modalTitle = document.getElementById('modal-title');
    const restartBtn = document.getElementById('restart-btn');
    const diffBtns = document.querySelectorAll('.diff-btn');
    const designBtns = document.querySelectorAll('.design-btn');

    // Параметры игры
    let rows = 9, cols = 9, totalMines = 10;
    let boardData = [];
    let revealed = [];
    let flagged = [];
    let timer = 0;
    let timerInterval = null;
    let gameOver = false;
    let firstClick = true;

    const difficulties = {
        easy:   { rows: 9,  cols: 9,  mines: 10 },
        medium: { rows: 12, cols: 12, mines: 30 },
        hard:   { rows: 16, cols: 16, mines: 60 }
    };

    // === ДИЗАЙН СИСТЕМА (с обновлением всех элементов) ===
    function setDesign(design) {
        document.body.classList.remove('design-light', 'design-dark', 'design-rose');
        document.body.classList.add(`design-${design}`);
        localStorage.setItem('minesweeper-design', design);
        designBtns.forEach(btn => {
            if(btn.dataset.design === design) btn.classList.add('active');
            else btn.classList.remove('active');
        });
        // Принудительно обновляем активную кнопку сложности, чтобы переприменить стили
        const activeDiff = document.querySelector('.diff-btn.active');
        if(activeDiff) {
            activeDiff.style.transform = 'scale(0.99)';
            setTimeout(() => { activeDiff.style.transform = ''; }, 50);
        }
    }

    // Загрузка сохранённого дизайна
    const savedDesign = localStorage.getItem('minesweeper-design');
    if(savedDesign && ['light','dark','rose'].includes(savedDesign)) {
        setDesign(savedDesign);
    } else {
        setDesign('light');
    }

    designBtns.forEach(btn => {
        btn.addEventListener('click', () => setDesign(btn.dataset.design));
    });

    // === Логика сапёра ===
    function formatTime(t) { return String(Math.min(999, t)).padStart(3, '0'); }

    function updateMinesUI() {
        let flaggedCount = 0;
        for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) if(flagged[i][j]) flaggedCount++;
        let remaining = totalMines - flaggedCount;
        if(remaining < 0) remaining = 0;
        minesLeftEl.textContent = String(remaining).padStart(3, '0');
    }

    function getCell(r,c) { return document.querySelector(`.cell[data-row='${r}'][data-col='${c}']`); }

    function buildBoardUI() {
        boardEl.innerHTML = '';
        boardEl.style.gridTemplateColumns = `repeat(${cols}, minmax(clamp(38px, 5.8vw, 56px), auto))`;
        for(let r=0; r<rows; r++) {
            for(let c=0; c<cols; c++) {
                const cell = document.createElement('div');
                cell.classList.add('cell');
                cell.dataset.row = r;
                cell.dataset.col = c;
                cell.addEventListener('click', (e) => { e.stopPropagation(); leftClick(r,c); });
                cell.addEventListener('contextmenu', (e) => { e.preventDefault(); rightClick(r,c); });
                boardEl.appendChild(cell);
            }
        }
    }

    function refreshVisuals() {
        for(let r=0; r<rows; r++) {
            for(let c=0; c<cols; c++) {
                const cell = getCell(r,c);
                if(!cell) continue;
                cell.classList.remove('revealed', 'flagged', 'mine');
                cell.innerHTML = '';

                if(flagged[r][c] && !revealed[r][c]) {
                    cell.classList.add('flagged');
                }
                if(revealed[r][c]) {
                    cell.classList.add('revealed');
                    cell.classList.remove('flagged');
                    if(boardData[r][c] === 'M') {
                        cell.innerHTML = '💣';
                        cell.classList.add('mine');
                    } else {
                        let val = boardData[r][c];
                        if(val > 0) {
                            cell.innerHTML = val;
                            if(val === 1) cell.style.color = '#3b82f6';
                            else if(val === 2) cell.style.color = '#10b981';
                            else if(val === 3) cell.style.color = '#f59e0b';
                            else if(val === 4) cell.style.color = '#ef4444';
                            else cell.style.color = '#8b5cf6';
                        } else {
                            cell.innerHTML = '';
                        }
                    }
                }
            }
        }
    }

    function placeMines(excludeR, excludeC) {
        for(let i=0;i<rows;i++) for(let j=0;j<cols;j++) boardData[i][j] = 0;
        let placed = 0;
        while(placed < totalMines) {
            const r = Math.floor(Math.random() * rows);
            const c = Math.floor(Math.random() * cols);
            if(Math.abs(r-excludeR) <= 1 && Math.abs(c-excludeC) <= 1) continue;
            if(boardData[r][c] === 'M') continue;
            boardData[r][c] = 'M';
            placed++;
        }
        calcNumbers();
    }

    function calcNumbers() {
        for(let r=0; r<rows; r++) {
            for(let c=0; c<cols; c++) {
                if(boardData[r][c] === 'M') continue;
                let cnt = 0;
                for(let dr=-1; dr<=1; dr++) {
                    for(let dc=-1; dc<=1; dc++) {
                        if(dr===0 && dc===0) continue;
                        let nr=r+dr, nc=c+dc;
                        if(nr>=0 && nr<rows && nc>=0 && nc<cols && boardData[nr][nc] === 'M') cnt++;
                    }
                }
                boardData[r][c] = cnt;
            }
        }
    }

    function revealCell(r,c) {
        if(r<0 || r>=rows || c<0 || c>=cols) return;
        if(revealed[r][c] || flagged[r][c]) return;
        if(boardData[r][c] === 'M') {
            revealed[r][c] = true;
            refreshVisuals();
            endGame(false);
            return;
        }
        revealed[r][c] = true;
        if(boardData[r][c] === 0) {
            for(let dr=-1; dr<=1; dr++)
                for(let dc=-1; dc<=1; dc++)
                    if(dr!==0 || dc!==0) revealCell(r+dr, c+dc);
        }
    }

    function leftClick(row,col) {
        if(gameOver) return;
        if(flagged[row][col] || revealed[row][col]) return;
        if(firstClick) {
            firstClick = false;
            placeMines(row, col);
            startTimer();
        }
        if(boardData[row][col] === 'M') {
            revealed[row][col] = true;
            refreshVisuals();
            endGame(false);
            return;
        }
        revealCell(row, col);
        refreshVisuals();
        checkWin();
    }

    function rightClick(row,col) {
        if(gameOver) return;
        if(firstClick) return;
        if(revealed[row][col]) return;
        flagged[row][col] = !flagged[row][col];
        updateMinesUI();
        refreshVisuals();
    }

    function startTimer() {
        if(timerInterval) clearInterval(timerInterval);
        timer = 0;
        timerEl.textContent = formatTime(0);
        timerInterval = setInterval(() => {
            if(!gameOver) {
                timer++;
                timerEl.textContent = formatTime(timer);
            }
        }, 1000);
    }

    function endGame(won) {
        if(gameOver) return;
        gameOver = true;
        clearInterval(timerInterval);
        if(won) {
            faceSpan.innerHTML = '🏆';
            modalTitle.innerHTML = 'ПОБЕДА! ✨';
            for(let i=0;i<rows;i++)
                for(let j=0;j<cols;j++)
                    if(boardData[i][j] === 'M' && !flagged[i][j]) flagged[i][j] = true;
            refreshVisuals();
        } else {
            faceSpan.innerHTML = '💀';
            modalTitle.innerHTML = 'ПОРАЖЕНИЕ ❌';
            for(let i=0;i<rows;i++)
                for(let j=0;j<cols;j++)
                    if(boardData[i][j] === 'M') revealed[i][j] = true;
            refreshVisuals();
        }
        modal.classList.add('show');
    }

    function checkWin() {
        let unrevealedSafe = 0;
        for(let i=0;i<rows;i++)
            for(let j=0;j<cols;j++)
                if(!revealed[i][j] && boardData[i][j] !== 'M') unrevealedSafe++;
        if(unrevealedSafe === 0) endGame(true);
    }

    function resetGame() {
        clearInterval(timerInterval);
        gameOver = false;
        firstClick = true;
        faceSpan.innerHTML = '😊';
        modal.classList.remove('show');
        boardData = Array(rows).fill().map(() => Array(cols).fill(0));
        revealed = Array(rows).fill().map(() => Array(cols).fill(false));
        flagged = Array(rows).fill().map(() => Array(cols).fill(false));
        timer = 0;
        timerEl.textContent = formatTime(0);
        updateMinesUI();
        buildBoardUI();
        refreshVisuals();
    }

    function setDifficulty(level) {
        const cfg = difficulties[level];
        if(!cfg) return;
        rows = cfg.rows;
        cols = cfg.cols;
        totalMines = cfg.mines;
        diffBtns.forEach(btn => {
            if(btn.dataset.level === level) btn.classList.add('active');
            else btn.classList.remove('active');
        });
        resetGame();
        updateMinesUI();
        const scrollDiv = document.querySelector('.board-scroll');
        if(scrollDiv) scrollDiv.scrollLeft = 0;
    }

    // Обработчики
    newGameBtn.addEventListener('click', resetGame);
    restartBtn.addEventListener('click', () => { resetGame(); modal.classList.remove('show'); });
    diffBtns.forEach(btn => btn.addEventListener('click', () => setDifficulty(btn.dataset.level)));

    // Инициализация
    rows = 9; cols = 9; totalMines = 10;
    resetGame();
    updateMinesUI();

    // Адаптация при изменении размера
    window.addEventListener('resize', () => {
        if(boardEl) boardEl.style.gridTemplateColumns = `repeat(${cols}, minmax(clamp(38px, 5.8vw, 56px), auto))`;
    });
})();