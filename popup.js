document.addEventListener('DOMContentLoaded', () => {
    const searchBox = document.getElementById('searchBox');
    const searchInDescription = document.getElementById('searchInDescription');
    const categoryFilter = document.getElementById('categoryFilter');
    const sortFilter = document.getElementById('sortFilter');
    const resetFilterBtn = document.getElementById('resetFilter');
    const templatesList = document.getElementById('templatesList');
    const favoritesList = document.getElementById('favoritesList');
    const addTemplateBtn = document.getElementById('addTemplateBtn');
    const editModal = document.getElementById('editModal');
    const confirmDeleteModal = document.getElementById('confirmDeleteModal');
    const infoModal = document.getElementById('infoModal');
    const modalTitle = document.getElementById('modalTitle');
    const templateName = document.getElementById('templateName');
    const templateContent = document.getElementById('templateContent');
    const templateDescription = document.getElementById('templateDescription');
    const templateCategory = document.getElementById('templateCategory');
    const newCategoryInput = document.getElementById('newCategoryInput');
    const isFavorite = document.getElementById('isFavorite');
    const saveTemplateBtn = document.getElementById('saveTemplateBtn');
    const deleteTemplateBtn = document.getElementById('deleteTemplateBtn');
    const closeBtn = document.querySelector('.close');
    const closeInfoBtn = document.querySelector('.close-info');
    const infoBtn = document.getElementById('infoBtn');
    const exportBtn = document.getElementById('exportBtn');
    const importFile = document.getElementById('importFile');
    const themeToggle = document.getElementById('themeToggle');
    const confirmDeleteYes = document.getElementById('confirmDeleteYes');
    const confirmDeleteNo = document.getElementById('confirmDeleteNo');

    let templates = [];
    let editingId = null;
    let currentFolder = null; // Состояние текущей открытой папки

    // Загрузка данных
    async function loadTemplates() {
    const result = await chrome.storage.local.get(['templates', 'categories']);
    templates = result.templates || [];
    const categories = result.categories || [];
    populateCategoryOptions(categories);
    }

    // Сохранение данных
    async function saveTemplates() {
    const categories = [...new Set(templates.map(t => t.category).filter(c => c))];
    await chrome.storage.local.set({ templates, categories });
    }

    // Заполнение выпадающих списков категорий
    function populateCategoryOptions(categories) {
    // Обновляем список для фильтра
    categoryFilter.innerHTML = '<option value="">Все категории</option>';
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categoryFilter.appendChild(option);
    });

    // Обновляем список для редактирования/добавления
    templateCategory.innerHTML = '<option value="">Без категории</option>';
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        templateCategory.appendChild(option);
    });
    }

    // Отображение шаблонов
    function renderTemplates() {
    favoritesList.innerHTML = '';
    templatesList.innerHTML = '';

    const query = searchBox.value.toLowerCase();
    // Используем currentFolder для навигации, если нет поиска
    const searchDesc = searchInDescription.checked;
    const sortOrder = sortFilter.value;

    let filtered = templates.filter(t => {
        const matchesSearch = !query ||
        t.name.toLowerCase().includes(query) ||
        t.content.toLowerCase().includes(query) ||
        (searchDesc && t.description && t.description.toLowerCase().includes(query));
        
        // Фильтр по категории применяется только если это НЕ спец-папка "Избранное"
        const matchesCategory = !currentFolder || currentFolder === '__favorites__' || t.category === currentFolder;
        
        return matchesSearch && matchesCategory;
    });

    // Сортировка
    if (sortOrder) {
        filtered.sort((a, b) => {
        switch (sortOrder) {
            case 'name-asc':
            return a.name.localeCompare(b.name);
            case 'name-desc':
            return b.name.localeCompare(a.name);
            case 'date-asc':
            return new Date(a.dateAdded) - new Date(b.dateAdded);
            case 'date-desc':
            return new Date(b.dateAdded) - new Date(a.dateAdded);
            default:
            return 0;
        }
        });
    }

    // Получаем все избранные (для счетчика и папки)
    // Важно: мы больше не отделяем others, чтобы избранные оставались в своих папках
    const allFavorites = templates.filter(t => t.isFavorite && (
        !query || t.name.toLowerCase().includes(query) || t.content.toLowerCase().includes(query)
    ));

    // Если ничего не найдено
    if (filtered.length === 0 && allFavorites.length === 0 && !query) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'empty-state';
        emptyMsg.textContent = templates.length === 0 ? 'Создайте свой первый шаблон!' : 'По вашему запросу ничего не найдено';
        templatesList.appendChild(emptyMsg);
    }

    // Скрываем старую секцию избранного, так как теперь это папка
    document.getElementById('favoritesSection').classList.add('hidden');

    // === ЛОГИКА ОТОБРАЖЕНИЯ (Drill-down) ===

    // 1. Если нет поиска и не выбрана категория -> Показываем СЕТКУ ПАПОК
    if (!searchBox.value && !currentFolder) {
        const grouped = filtered.reduce((acc, t) => {
            const cat = t.category || 'Без категории';
            if (!acc[cat]) acc[cat] = [];
            acc[cat].push(t);
            return acc;
        }, {});

        const foldersGrid = document.createElement('div');
        foldersGrid.className = 'folders-grid';

        // 1.1 Добавляем папку "Избранное" вручную первой
        if (allFavorites.length > 0 || templates.length > 0) {
            const favCard = document.createElement('div');
            favCard.className = 'folder-card favorites';
            favCard.innerHTML = `
                <div class="folder-icon">⭐</div>
                <div class="name">Избранное</div>
                <div class="count">${allFavorites.length}</div>
            `;
            favCard.addEventListener('click', () => {
                currentFolder = '__favorites__';
                renderTemplates();
            });
            foldersGrid.appendChild(favCard);
        }

        // 1.2 Остальные папки
        Object.entries(grouped).forEach(([cat, list]) => {
            const folderCard = document.createElement('div');
            folderCard.className = 'folder-card';
            folderCard.innerHTML = `
                <div class="folder-icon">📁</div>
                <div class="name">${cat}</div>
                <div class="count">${list.length}</div>
            `;
            
            // Клик по папке устанавливает фильтр и перерисовывает
            folderCard.addEventListener('click', () => {
                currentFolder = cat;
                categoryFilter.value = cat; // Синхронизируем дропдаун
                renderTemplates();
            });
            foldersGrid.appendChild(folderCard);
        });
        templatesList.appendChild(foldersGrid);
    } 
    // 2. Если есть поиск ИЛИ выбрана категория -> Показываем ШАБЛОНЫ
    else {
        // Если выбрана категория, добавляем кнопку НАЗАД
        if (currentFolder && !searchBox.value) {
            const isFavFolder = currentFolder === '__favorites__';
            const navHeader = document.createElement('div');
            navHeader.className = 'nav-header';
            navHeader.title = "Нажмите, чтобы вернуться к папкам";
            navHeader.innerHTML = `
                <button class="back-btn" title="Назад">←</button>
                <div class="nav-title">${isFavFolder ? '⭐ Избранное' : '📁 ' + currentFolder}</div>
            `;
            
            navHeader.addEventListener('click', () => {
                currentFolder = null;
                categoryFilter.value = ""; // Сброс категории
                renderTemplates();
            });
            templatesList.appendChild(navHeader);
        }

        // Если это поиск, группируем результаты (как и было)
        if (searchBox.value) {
        const grouped = filtered.reduce((acc, t) => {
        const cat = t.category || 'Без категории';
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push(t);
        return acc;
        }, {});

        for (const [cat, list] of Object.entries(grouped)) {
        const catDiv = document.createElement('div');
        catDiv.className = 'section';
        catDiv.innerHTML = `<h3>${cat}</h3><div class="templates-grid-view"></div>`;
        const grid = catDiv.querySelector('.templates-grid-view');
        list.forEach(t => {
            const item = createTemplateElement(t);
            grid.appendChild(item);
        });
        templatesList.appendChild(catDiv);
        }
        } else {
            // Если открыта папка "Избранное" -> ГРУППИРУЕМ по категориям (как в первой версии)
            if (currentFolder === '__favorites__') {
                const favs = templates.filter(t => t.isFavorite);
                const groupedFavs = favs.reduce((acc, t) => {
                    const cat = t.category || 'Без категории';
                    if (!acc[cat]) acc[cat] = [];
                    acc[cat].push(t);
                    return acc;
                }, {});

                for (const [cat, list] of Object.entries(groupedFavs)) {
                    const catDiv = document.createElement('div');
                    catDiv.className = 'section';
                    catDiv.innerHTML = `<h3>${cat}</h3><div class="templates-grid-view"></div>`;
                    const grid = catDiv.querySelector('.templates-grid-view');
                    list.forEach(t => {
                        grid.appendChild(createTemplateElement(t));
                    });
                    templatesList.appendChild(catDiv);
                }
            } 
            // Если обычная папка -> показываем плоскую сетку
            else {
            const grid = document.createElement('div');
            grid.className = 'templates-grid-view';
            // Фильтруем именно по текущей папке
            filtered.filter(t => t.category === currentFolder).forEach(t => {
            const item = createTemplateElement(t);
            grid.appendChild(item);
            });
            templatesList.appendChild(grid);
            }
        }
    }
    }

    // Создание элемента шаблона
    function createTemplateElement(t) {
    const item = document.createElement('div');
    item.className = 'template-item';
    
    // Формируем подсказку: Название + (Описание или Промпт)
    const tooltipText = t.description ? t.description : t.content;
    item.title = `${t.name}\n\n${tooltipText}`;

    item.innerHTML = `
        <div class="template-header">
        <span class="name">${t.name}</span>
        <div class="actions">
            <button class="fav-btn" title="Избранное">${t.isFavorite ? '🧡' : '🤍'}</button>
        </div>
        </div>
    `;

    const favBtn = item.querySelector('.fav-btn');
    favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavorite(t.id);
    });

    item.addEventListener('click', (e) => {
        // Проверяем, что клик был не по кнопкам
        if (!e.target.closest('button')) {
        navigator.clipboard.writeText(t.content).then(() => {
            // Визуальный фидбек копирования
            item.classList.add('copied');
            setTimeout(() => {
                item.classList.remove('copied');
            }, 500);
        });
        }
    });

    item.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        openEditModal(t);
    });

    return item;
    }

    // Открытие модального окна
    function openEditModal(t = null) {
    editingId = t ? t.id : null;
    modalTitle.textContent = t ? 'Редактировать шаблон' : 'Добавить шаблон';
    templateName.value = t ? t.name : '';
    templateContent.value = t ? t.content : '';
    templateDescription.value = t ? t.description || '' : '';
    templateCategory.value = t ? t.category || '' : '';
    newCategoryInput.value = '';
    isFavorite.checked = t ? t.isFavorite : false;
    deleteTemplateBtn.style.display = t ? 'block' : 'none';
    editModal.classList.remove('hidden');
    }

    // Сохранение шаблона
    saveTemplateBtn.addEventListener('click', async () => {
    const name = templateName.value.trim();
    const content = templateContent.value.trim();
    const description = templateDescription.value.trim();
    let category = templateCategory.value;
    const newCat = newCategoryInput.value.trim();

    if (newCat) {
        category = newCat;
        const currentCats = (await chrome.storage.local.get('categories')).categories || [];
        // Обновляем список категорий, добавив новую
        const updatedCats = [...new Set([...currentCats, newCat])];
        populateCategoryOptions(updatedCats);
    }

    const favorite = isFavorite.checked;

    if (!name || !content) return;

    if (editingId !== null) {
        templates = templates.map(t => t.id === editingId ? { ...t, name, content, description, category, isFavorite: favorite } : t);
    } else {
        templates.push({
        id: Date.now(),
        name,
        content,
        description: description || null,
        category,
        isFavorite: favorite,
        dateAdded: new Date().toISOString()
        });
    }

    await saveTemplates();
    renderTemplates();
    editModal.classList.add('hidden');
    });

    // Удаление шаблона
    deleteTemplateBtn.addEventListener('click', () => {
    if (editingId !== null) {
        confirmDeleteModal.classList.remove('hidden');
    }
    });

    confirmDeleteYes.addEventListener('click', async () => {
    if (editingId !== null) {
        templates = templates.filter(t => t.id !== editingId);
        await saveTemplates();
        renderTemplates();
        confirmDeleteModal.classList.add('hidden');
        editModal.classList.add('hidden');
    }
    });

    confirmDeleteNo.addEventListener('click', () => {
    confirmDeleteModal.classList.add('hidden');
    });

    // Переключение избранного
    async function toggleFavorite(id) {
    templates = templates.map(t => t.id === id ? { ...t, isFavorite: !t.isFavorite } : t);
    await saveTemplates();
    renderTemplates();
    }

    // Сброс фильтра
    resetFilterBtn.addEventListener('click', () => {
    searchBox.value = '';
    currentFolder = null;
    categoryFilter.value = '';
    sortFilter.value = 'default';
    searchInDescription.checked = false;
    renderTemplates();
    });

    // Открытие/закрытие модального окна информации
    infoBtn.addEventListener('click', () => {
    infoModal.classList.remove('hidden');
    });

    closeInfoBtn.addEventListener('click', () => {
    infoModal.classList.add('hidden');
    });

    // Экспорт с использованием chrome.downloads
    exportBtn.addEventListener('click', async () => {
    const dataStr = JSON.stringify({ templates }, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    try {
        await chrome.downloads.download({
        url: url,
        filename: 'prompt-templates.json',
        saveAs: true
        });
    } catch (err) {
        console.error('Ошибка экспорта:', err);
        alert('Не удалось экспортировать файл. Проверьте настройки разрешений.');
    } finally {
        URL.revokeObjectURL(url);
    }
    });

    // Импорт
    importFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
        try {
        const imported = JSON.parse(event.target.result);
        if (imported.templates && Array.isArray(imported.templates)) {
            templates = imported.templates;
            await saveTemplates();
            renderTemplates();
        }
        } catch (err) {
        alert('Ошибка при импорте файла');
        }
    };
    reader.readAsText(file);
    });

    // Тема
    const currentTheme = localStorage.getItem('theme') || 'dark';
    if (currentTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    themeToggle.textContent = '🌙';
    } else {
    themeToggle.textContent = '☀️';
    }

    themeToggle.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    if (isDark) {
        document.documentElement.setAttribute('data-theme', 'light');
        themeToggle.textContent = '🌙';
        localStorage.setItem('theme', 'light');
    } else {
        document.documentElement.removeAttribute('data-theme');
        themeToggle.textContent = '☀️';
        localStorage.setItem('theme', 'dark');
    }
    });

    // Обновление категорий и сортировки при поиске
    searchBox.addEventListener('input', renderTemplates);
    searchInDescription.addEventListener('change', renderTemplates);
    categoryFilter.addEventListener('change', () => {
        currentFolder = categoryFilter.value;
        renderTemplates();
    });
    sortFilter.addEventListener('change', renderTemplates);

    // Открытие модального окна
    addTemplateBtn.addEventListener('click', () => openEditModal());

    // Закрытие модальных окон
    closeBtn.addEventListener('click', () => editModal.classList.add('hidden'));
    closeInfoBtn.addEventListener('click', () => infoModal.classList.add('hidden'));
    window.addEventListener('click', (e) => {
    if (e.target === editModal) editModal.classList.add('hidden');
    if (e.target === infoModal) infoModal.classList.add('hidden');
    });

    // Загрузка и отображение
    loadTemplates().then(renderTemplates);
});