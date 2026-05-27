document.addEventListener('DOMContentLoaded', () => {
    const allProductsGrid = document.getElementById('all-products-grid');
    const noProductsMessage = allProductsGrid.querySelector('.no-products-message');

    let products = [];
    const dbName = 'ShopManagerDB';
    const storeName = 'products';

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
        try {
            const db = await initDB();
            const tx = db.transaction(storeName, 'readonly');
            const store = tx.objectStore(storeName);
            const request = store.getAll();

            request.onsuccess = () => {
                products = request.result;
                renderAllProducts();
            };
        } catch (error) {
            console.error("Failed to load database:", error);
        }
    };

    // Render all products to the DOM
    const renderAllProducts = () => {
        allProductsGrid.innerHTML = ''; // Clear current list

        if (products.length === 0) {
            noProductsMessage.style.display = 'block';
            allProductsGrid.appendChild(noProductsMessage); // Ensure message is present
            return;
        } else {
            noProductsMessage.style.display = 'none';
        }

        products.forEach(product => {
            const productCard = document.createElement('div');
            productCard.classList.add('product-card'); // Reuse existing product-card style

            // SKU as a floating badge
            const skuBadge = document.createElement('div');
            skuBadge.classList.add('sku-badge');
            skuBadge.textContent = product.sku;
            productCard.appendChild(skuBadge);

            const comingSoonImg = 'https://placehold.co/400x400?text=Coming+Soon';
            const imageUrl = product.imageUrl || comingSoonImg;
            const img = document.createElement('img');
            img.src = imageUrl;
            img.alt = product.description;
            img.onerror = function() {
                this.onerror = null;
                this.src = comingSoonImg;
            };
            productCard.appendChild(img);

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
                <span>Stock: <span class="stock-badge">${product.stock}</span></span>
                <span>Expiry: <span class="expiry-text">${product.expiration || 'N/A'}</span></span>
            `;
            infoDiv.appendChild(metaDiv);

            const actionBtn = document.createElement('button');
            actionBtn.classList.add('add-to-cart-btn');
            actionBtn.textContent = 'Add to Cart';
            infoDiv.appendChild(actionBtn);

            productCard.appendChild(infoDiv);

            allProductsGrid.appendChild(productCard);
        });
    };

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