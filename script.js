document.addEventListener('DOMContentLoaded', () => {
    const productForm = document.getElementById('product-form');
    const productListDiv = document.getElementById('product-list');
    const categoryLinksDiv = document.getElementById('category-links');
    const noProductsMessage = document.querySelector('.no-products-message');

    const managerView = document.getElementById('manager-view');
    const shopView = document.getElementById('shop-view');
    const toggleViewBtn = document.getElementById('toggle-view-btn');
    const csvUploadInput = document.getElementById('csv-upload');
    const searchInput = document.getElementById('search-input');
    const managerCategoryFilterSelect = document.getElementById('manager-category-filter');
    const managerSearchInput = document.getElementById('manager-search-input');
    const exportExcelBtn = document.getElementById('export-excel-btn');
    const dashboardBtn = document.getElementById('dashboard-btn');
    const dashboardView = document.getElementById('dashboard-view');
    const backToManagerBtn = document.getElementById('back-to-manager-btn');
    const totalProductsCount = document.getElementById('total-products-count');
    const totalCategoriesCount = document.getElementById('total-categories-count');
    const totalLowStockCount = document.getElementById('total-low-stock-count');
    const totalExpiredCount = document.getElementById('total-expired-count');
    
    let products = [];
    let currentFilter = 'all';
    let searchTerm = '';
    let managerSearchTerm = '';
    let managerCategoryFilter = 'all';
    let managerPage = 1;
    const itemsPerPage = 10;
    let editingSku = null;
    let categoryChart = null;

    const dbName = 'ShopManagerDB';
    const storeName = 'products';

    // Initialize IndexedDB
    const initDB = () => {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(dbName, 1);
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(storeName)) {
                    db.createObjectStore(storeName, { keyPath: 'sku' });
                }
            };
            request.onsuccess = (e) => resolve(e.target.result);
            request.onerror = (e) => reject(e.target.error);
        });
    };

    // Load products from IndexedDB
    const loadProducts = async () => {
        const db = await initDB();
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const request = store.getAll();

        request.onsuccess = () => {
            products = request.result;
            renderShopViewProducts();
            renderManagerTable();
            populateTopNavCategories();
        };
    };

    // Save products to IndexedDB
    const saveProducts = async () => {
        const db = await initDB();
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        
        store.clear(); // Clear existing to sync with local array
        products.forEach(product => store.put(product));
    };

    // Render the product inventory table in manager view
    const renderManagerTable = () => {
        const tableBody = document.getElementById('inventory-table-body');
        const paginationDiv = document.getElementById('manager-pagination');
        if (!tableBody) return;

        tableBody.innerHTML = '';
        
        const filteredManagerProducts = products.filter(p => {
            const matchesSearch = p.sku.toLowerCase().includes(managerSearchTerm.toLowerCase()) || 
                                  p.description.toLowerCase().includes(managerSearchTerm.toLowerCase());
            const matchesCategory = managerCategoryFilter === 'all' || p.category === managerCategoryFilter;
            
            return matchesSearch && matchesCategory;
        });

        const start = (managerPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const pagedProducts = filteredManagerProducts.slice(start, end);

        pagedProducts.forEach(product => {
            const row = document.createElement('tr');
            if (editingSku === product.sku) {
                row.innerHTML = `
                    <td>${product.sku}</td>
                    <td><input type="text" class="edit-input" id="edit-desc" value="${product.description}"></td>
                    <td><input type="number" class="edit-input" id="edit-stock" value="${product.stock}"></td>
                    <td><input type="text" class="edit-input" id="edit-cat" value="${product.category}"></td>
                    <td><input type="date" class="edit-input" id="edit-expiry" value="${product.expiration || ''}"></td>
                    <td>
                        <button class="btn-save" data-sku="${product.sku}">Save</button>
                        <button class="btn-cancel">Cancel</button>
                    </td>
                `;
            } else {
                row.innerHTML = `
                    <td>${product.sku}</td>
                    <td>${product.description}</td>
                    <td>${product.stock}</td>
                    <td>${product.category}</td>
                    <td>${product.expiration || 'N/A'}</td>
                    <td>
                        <button class="btn-edit" data-sku="${product.sku}">Edit</button>
                        <button class="btn-delete" data-sku="${product.sku}">Delete</button>
                    </td>
                `;
            }
            tableBody.appendChild(row);
        });

        // Pagination controls
        paginationDiv.innerHTML = '';
        const totalPages = Math.ceil(filteredManagerProducts.length / itemsPerPage);
        for (let i = 1; i <= totalPages; i++) {
            const btn = document.createElement('button');
            btn.textContent = i;
            if (i === managerPage) btn.classList.add('active');
            btn.addEventListener('click', () => {
                managerPage = i;
                renderManagerTable();
            });
            paginationDiv.appendChild(btn);
        }

        // Handle edit clicks
        tableBody.querySelectorAll('.btn-edit').forEach(btn => {
            btn.addEventListener('click', () => {
                editingSku = btn.getAttribute('data-sku');
                renderManagerTable();
            });
        });

        // Handle cancel clicks
        tableBody.querySelectorAll('.btn-cancel').forEach(btn => {
            btn.addEventListener('click', () => {
                editingSku = null;
                renderManagerTable();
            });
        });

        // Handle save clicks
        tableBody.querySelectorAll('.btn-save').forEach(btn => {
            btn.addEventListener('click', () => {
                const sku = btn.getAttribute('data-sku');
                const productIndex = products.findIndex(p => p.sku === sku);
                
                if (productIndex !== -1) {
                    products[productIndex].description = document.getElementById('edit-desc').value;
                    products[productIndex].stock = parseInt(document.getElementById('edit-stock').value) || 0;
                    products[productIndex].category = document.getElementById('edit-cat').value;
                    products[productIndex].expiration = document.getElementById('edit-expiry').value;
                    
                    saveProducts();
                    editingSku = null;
                    renderManagerTable();
                    renderShopViewProducts();
                    populateTopNavCategories();
                }
            });
        });

        // Handle delete clicks
        tableBody.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                const skuToDelete = btn.getAttribute('data-sku');
                if (confirm(`Are you sure you want to delete SKU: ${skuToDelete}?`)) {
                    products = products.filter(p => p.sku !== skuToDelete);
                    saveProducts();
                    renderShopViewProducts();
                    renderManagerTable();
                    populateTopNavCategories();
                }
            });
        });
    };

    // Render Dashboard statistics
    const renderDashboard = () => {
        totalProductsCount.textContent = products.length;

        // Calculate Low Stock (less than 10)
        const lowStockItems = products.filter(p => p.stock < 10);
        totalLowStockCount.textContent = lowStockItems.length;

        // Calculate Expired Items
        const today = new Date().toISOString().split('T')[0];
        const expiredItems = products.filter(p => p.expiration && p.expiration < today);
        totalExpiredCount.textContent = expiredItems.length;
        
        // Aggregate data for the chart
        const categoryData = products.reduce((acc, p) => {
            const cat = p.category || 'Uncategorized';
            acc[cat] = (acc[cat] || 0) + 1;
            return acc;
        }, {});
        
        const labels = Object.keys(categoryData);
        const data = Object.values(categoryData);
        
        totalCategoriesCount.textContent = labels.length;

        const ctx = document.getElementById('categoryChart').getContext('2d');
        
        // Destroy existing chart instance to prevent memory leaks and overlaying
        if (categoryChart) {
            categoryChart.destroy();
        }

        categoryChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: '#3498db',
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: '#2c3e50',
                        padding: 12,
                        cornerRadius: 4,
                        displayColors: false
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        border: { display: false }
                    },
                    y: {
                        beginAtZero: true,
                        border: { display: false },
                        grid: { color: '#f0f2f5' },
                        ticks: {
                            stepSize: 1,
                            color: '#95a5a6'
                        }
                    }
                }
            }
        });
    };

    // Render products to the DOM (for the shop view)
    const renderShopViewProducts = () => {
        productListDiv.innerHTML = ''; // Clear current list

        // Toggle the column grid class based on the current filter
        if (currentFilter === 'all') {
            productListDiv.classList.add('all-categories-grid');
        } else {
            productListDiv.classList.remove('all-categories-grid');
        }
        
        if (products.length === 0) {
            noProductsMessage.style.display = 'block';
            return;
        } else {
            noProductsMessage.style.display = 'none';
        }

        // Filter products based on selected category and search term
        const filteredProducts = products.filter(p => {
            const matchesCategory = currentFilter === 'all' || p.category === currentFilter;
            const matchesSearch = 
                p.sku.toLowerCase().includes(searchTerm.toLowerCase()) || 
                p.description.toLowerCase().includes(searchTerm.toLowerCase());
            
            return matchesCategory && matchesSearch;
        });

        // Group products by category for the sections
        const productsByCategory = filteredProducts.reduce((acc, product) => {
            const category = product.category || 'Uncategorized';
            if (!acc[category]) {
                acc[category] = [];
            }
            acc[category].push(product);
            return acc;
        }, {});

        // Render each category section
        for (const category in productsByCategory) {
            const categorySection = document.createElement('div');
            categorySection.classList.add('category-section');
            // Create a safe ID for the anchor link
            const categoryId = `cat-${category.replace(/\s+/g, '-').toLowerCase()}`;
            categorySection.id = categoryId;

            const categoryTitle = document.createElement('h3');
            categoryTitle.textContent = category;
            categorySection.appendChild(categoryTitle);

            const productGrid = document.createElement('div');
            productGrid.classList.add('product-grid');

            productsByCategory[category].forEach(product => {
                const productCard = document.createElement('div');
                productCard.classList.add('product-card');

                // SKU Badge
                const skuBadge = document.createElement('div');
                skuBadge.classList.add('sku-badge');
                skuBadge.textContent = product.sku;
                productCard.appendChild(skuBadge);

                const comingSoonImg = 'https://placehold.co/400x400?text=Coming+Soon';
                const imageUrl = product.imageUrl || comingSoonImg;
                const imageWrapper = document.createElement('div');
                imageWrapper.classList.add('image-wrapper');
                imageWrapper.innerHTML = `
                    <img src="${imageUrl}" alt="${product.description}" onerror="this.onerror=null;this.src='${comingSoonImg}';">
                    <div class="image-overlay">View Details</div>
                `;
                productCard.appendChild(imageWrapper);

                const infoDiv = document.createElement('div');
                infoDiv.classList.add('product-info');

                const titleElem = document.createElement('h4');
                titleElem.classList.add('product-title');
                titleElem.textContent = product.description;
                titleElem.title = product.description; // Native tooltip for clamped text
                infoDiv.appendChild(titleElem);

                const metaDiv = document.createElement('div');
                metaDiv.classList.add('product-meta');
                metaDiv.innerHTML = `
                    <span>Stock: <span class="stock-badge ${product.stock < 10 ? 'low-stock' : ''}">${product.stock}</span></span>
                    <span>Expires: <span class="expiry-text">${product.expiration || 'N/A'}</span></span>
                `;
                infoDiv.appendChild(metaDiv);

                const actionBtn = document.createElement('button');
                actionBtn.classList.add('add-to-cart-btn');
                actionBtn.textContent = 'Add to List';
                infoDiv.appendChild(actionBtn);

                productCard.appendChild(infoDiv);
                productGrid.appendChild(productCard);
            });
            categorySection.appendChild(productGrid);
            productListDiv.appendChild(categorySection);
        }
    };

    // Populate top navigation category links
    const populateTopNavCategories = () => {
        const categories = [...new Set(products.map(p => p.category))]; // Get unique categories
        
        // Calculate counts per category
        const categoryCounts = products.reduce((acc, p) => {
            const cat = p.category || 'Uncategorized';
            acc[cat] = (acc[cat] || 0) + 1;
            return acc;
        }, {});

        // Populate Top Nav Links
        categoryLinksDiv.innerHTML = '';

        // Populate Manager Category Filter
        managerCategoryFilterSelect.innerHTML = '<option value="all">All Categories</option>';
        categories.sort().forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            if (managerCategoryFilter === category) option.selected = true;
            managerCategoryFilterSelect.appendChild(option);
        });

        // Add "All" link to reset filter
        const allLink = document.createElement('a');
        allLink.href = "#";
        allLink.innerHTML = `All <span class="category-count">${products.length}</span>`;
        allLink.classList.toggle('active', currentFilter === 'all');
        allLink.addEventListener('click', (e) => {
            e.preventDefault();
            currentFilter = 'all';
            renderShopViewProducts();
            populateTopNavCategories();
        });
        categoryLinksDiv.appendChild(allLink);

        let moreDropdown = null;
        let dropdownMenu = null;

        categories.sort().forEach((category, index) => {
            const count = categoryCounts[category] || 0;
            // Top Navigation Link
            const navLink = document.createElement('a');
            navLink.href = "#";
            navLink.innerHTML = `${category} <span class="category-count">${count}</span>`;
            navLink.classList.toggle('active', currentFilter === category);
            
            navLink.addEventListener('click', (e) => {
                e.preventDefault();
                currentFilter = category;
                renderShopViewProducts();
                populateTopNavCategories();
                if (shopView.classList.contains('hidden')) {
                    toggleViewBtn.click();
                }
            });

            if (index < 10) {
                categoryLinksDiv.appendChild(navLink);
            } else {
                if (index === 10) {
                    moreDropdown = document.createElement('div');
                    moreDropdown.className = 'more-dropdown';
                    const moreBtn = document.createElement('a');
                    moreBtn.href = "#";
                    moreBtn.textContent = "More Categories ▼";
                    moreDropdown.appendChild(moreBtn);
                    
                    dropdownMenu = document.createElement('div');
                    dropdownMenu.className = 'dropdown-menu';
                    moreDropdown.appendChild(dropdownMenu);
                    categoryLinksDiv.appendChild(moreDropdown);
                }
                dropdownMenu.appendChild(navLink);
            }
        });
    };

    // Handle form submission
    productForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const imageUrl = document.getElementById('image-url').value;

        const newProduct = {
            sku: document.getElementById('sku').value,
            description: document.getElementById('description').value,
            stock: parseInt(document.getElementById('stock').value),
            expiration: document.getElementById('expiration').value,
            category: document.getElementById('category').value,
            imageUrl: imageUrl
        };
        products.push(newProduct);
        saveProducts();
        productForm.reset(); // Clear the form
        renderShopViewProducts();
        renderManagerTable();
        populateTopNavCategories();
    });

    // Handle CSV Upload
    csvUploadInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target.result;
            const lines = text.split(/\r?\n/);
            const newProducts = [];

            // Start from index 1 to skip header row (Assuming CSV has a header)
            for (let i = 1; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;

                const columns = line.split(',').map(item => item.trim());
                
                if (columns.length >= 5) {
                    newProducts.push({
                        sku: columns[0],
                        description: columns[1],
                        stock: parseInt(columns[2]) || 0,
                        expiration: columns[3],
                        category: columns[4],
                        imageUrl: columns[5] || '' // Support for optional 6th column: Image URL
                    });
                }
            }

            products = [...products, ...newProducts];
            saveProducts();
            renderShopViewProducts();
            renderManagerTable();
            populateTopNavCategories();
            csvUploadInput.value = ''; // Reset input
            alert(`Successfully imported ${newProducts.length} products!`);
        };
        reader.readAsText(file);
    });

    // Handle view toggle button
    toggleViewBtn.addEventListener('click', () => {
        if (managerView.classList.contains('hidden')) {
            managerView.classList.remove('hidden');
            shopView.classList.add('hidden');
            toggleViewBtn.textContent = 'Show Shop';
        } else {
            managerView.classList.add('hidden');
            shopView.classList.remove('hidden');
            toggleViewBtn.textContent = 'Show Manager';
        }
    });

    // Handle search input
    searchInput.addEventListener('input', (e) => {
        searchTerm = e.target.value;
        // Automatically switch to shop view if searching while in manager view
        if (shopView.classList.contains('hidden') && searchTerm.trim() !== '') {
            toggleViewBtn.click();
        }
        renderShopViewProducts();
    });

    // Handle Dashboard button click
    dashboardBtn.addEventListener('click', () => {
        managerView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
        renderDashboard();
    });

    // Handle Back to Manager button click
    backToManagerBtn.addEventListener('click', () => {
        dashboardView.classList.add('hidden');
        managerView.classList.remove('hidden');
    });

    // Update dashboard if data changes while it's open
    const updateDashboardIfVisible = () => {
        if (!dashboardView.classList.contains('hidden')) {
            renderDashboard();
        }
    };

    // Handle manager inventory search
    managerSearchInput.addEventListener('input', (e) => {
        managerSearchTerm = e.target.value;
        managerPage = 1; // Reset to first page on search
        renderManagerTable();
        updateDashboardIfVisible();
    });

    // Handle manager category filter change
    managerCategoryFilterSelect.addEventListener('change', (e) => {
        managerCategoryFilter = e.target.value;
        managerPage = 1; // Reset to first page
        renderManagerTable();
    });

    // Export to Excel with Images
    exportExcelBtn.addEventListener('click', () => {
        if (products.length === 0) {
            alert("No products to export.");
            return;
        }

        let tableHtml = `
            <table border="1">
                <thead>
                    <tr style="background-color: #34495e; color: #ffffff;">
                        <th>Image</th>
                        <th>SKU</th>
                        <th>Description</th>
                        <th>Stock</th>
                        <th>Expiration</th>
                        <th>Category</th>
                    </tr>
                </thead>
                <tbody>
        `;

        products.forEach(p => {
            tableHtml += `
                <tr>
                    <td style="width: 100px; height: 100px;">
                        ${p.imageUrl ? `<img src="${p.imageUrl}" width="90" height="90">` : 'No Image'}
                    </td>
                    <td>${p.sku}</td>
                    <td>${p.description}</td>
                    <td>${p.stock}</td>
                    <td>${p.expiration || 'N/A'}</td>
                    <td>${p.category}</td>
                </tr>
            `;
        });

        tableHtml += '</tbody></table>';

        const blob = new Blob(['\ufeff', tableHtml], { type: 'application/vnd.ms-excel' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'inventory_list.xls';
        a.click();
        URL.revokeObjectURL(url);
    });

    // Back to Top Functionality
    const backToTopBtn = document.getElementById('back-to-top');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 300) {
            backToTopBtn.style.display = 'block';
        } else {
            backToTopBtn.style.display = 'none';
        }
    });
    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Initial load
    loadProducts();
});