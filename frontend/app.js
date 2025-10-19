const API_BASE = window.__API_BASE__ ?? '';

const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const resultsGrid = document.getElementById('results-grid');
const pager = document.getElementById('pager');
const exploreContainer = document.getElementById('explore-rows');
const recommendForm = document.getElementById('recommend-form');
const recommendInput = document.getElementById('recommend-input');
const recommendOutput = document.getElementById('recommend-output');
const recommendStatus = document.getElementById('recommend-status');
const modal = document.getElementById('modal');
const modalContent = document.getElementById('modal-content');
const modalClose = document.getElementById('modal-close');
const modalCloseButton = document.getElementById('modal-close-button');
const cardTemplate = document.getElementById('movie-card-template');

const GENRE_ROWS = [
  'Action',
  'Comedy',
  'Drama',
  'Science Fiction',
  'Fantasy',
  'Romance',
];

async function fetchJSON(endpoint, params) {
  const url = new URL(endpoint, API_BASE || window.location.origin);
  if (params) {
    Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .forEach(([key, value]) => url.searchParams.append(key, value));
  }

  const response = await fetch(url, {
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Request failed (${response.status}): ${text || response.statusText}`);
  }

  return response.json();
}

function clear(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

function createCard(movie) {
  const node = cardTemplate.content.firstElementChild.cloneNode(true);
  const button = node.querySelector('.card-body');
  node.dataset.movieId = movie.movie_id;
  button.dataset.movieId = movie.movie_id;
  node.querySelector('.card-title').textContent = movie.title;
  node.querySelector('.card-meta').textContent = [movie.year, movie.genres?.join(', ')]
    .filter(Boolean)
    .join(' • ');
  node.querySelector('.card-overview').textContent = movie.overview || 'No overview available.';
  return node;
}

function renderSearchResults(movies, currentPage) {
  clear(resultsGrid);
  resultsGrid.classList.remove('empty-state');

  if (!movies.length) {
    resultsGrid.classList.add('empty-state');
    resultsGrid.innerHTML = '<p>No movies found. Try another search term.</p>';
    pager.textContent = '';
    return;
  }

  movies.forEach((movie) => {
    resultsGrid.appendChild(createCard(movie));
  });

  pager.textContent = `Page ${currentPage}`;
}

async function handleSearch(event) {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) return;

  resultsGrid.innerHTML = '<p>Searching...</p>';
  resultsGrid.classList.add('empty-state');
  pager.textContent = '';

  try {
    const data = await fetchJSON('/search', { q: query, page: 1 });
    renderSearchResults(data.movies, data.current_page);
  } catch (error) {
    console.error(error);
    resultsGrid.innerHTML = `<p class="error">${error.message}</p>`;
  }
}

async function loadExploreRows() {
  clear(exploreContainer);

  for (const genre of GENRE_ROWS) {
    try {
      const data = await fetchJSON('/explore', { genre });
      const row = document.createElement('section');
      row.className = 'row';
      const header = document.createElement('div');
      header.className = 'row-header';
      header.innerHTML = `<span>${genre}</span><span>${data.movies.length} titles</span>`;
      const scroll = document.createElement('div');
      scroll.className = 'row-scroll';

      data.movies.slice(0, 20).forEach((movie) => {
        scroll.appendChild(createCard(movie));
      });

      row.appendChild(header);
      row.appendChild(scroll);
      exploreContainer.appendChild(row);
    } catch (error) {
      console.error('Failed to load genre', genre, error);
    }
  }
}

function formatRecommendation(result) {
  const fragment = document.createDocumentFragment();
  const title = document.createElement('h3');
  title.textContent = 'Your Picks';
  fragment.appendChild(title);

  const text = document.createElement('p');
  text.className = 'recommendation-text';
  text.textContent = result.recommendation.trim();
  fragment.appendChild(text);

  if (result.movies_considered?.length) {
    const label = document.createElement('p');
    label.textContent = 'Movies considered:';
    fragment.appendChild(label);

    const list = document.createElement('div');
    list.className = 'movies-considered';
    result.movies_considered.forEach((movie) => {
      const pill = document.createElement('span');
      pill.textContent = movie.title;
      list.appendChild(pill);
    });
    fragment.appendChild(list);
  }

  return fragment;
}

async function handleRecommend(event) {
  event.preventDefault();
  const occasion = recommendInput.value.trim();
  if (!occasion) return;

  recommendStatus.textContent = 'Thinking...';
  recommendForm.querySelector('button').disabled = true;
  clear(recommendOutput);
  recommendOutput.classList.remove('error');

  try {
    const data = await fetchJSON('/recommend', { occasion });
    recommendOutput.appendChild(formatRecommendation(data));
  } catch (error) {
    console.error(error);
    const err = document.createElement('p');
    err.className = 'error';
    err.textContent = error.message;
    recommendOutput.appendChild(err);
  } finally {
    recommendForm.querySelector('button').disabled = false;
    recommendStatus.textContent = '';
  }
}

async function openMovieModal(movieId) {
  if (!movieId) return;
  modal.setAttribute('aria-hidden', 'false');
  modalContent.innerHTML = '<p>Loading...</p>';

  try {
    const data = await fetchJSON(`/movie/${movieId}`);
    modalContent.innerHTML = '';

    const title = document.createElement('h3');
    title.id = 'modal-title';
    title.textContent = data.movie.title;
    modalContent.appendChild(title);

    const meta = document.createElement('p');
    meta.className = 'card-meta';
    meta.textContent = [data.movie.year, data.movie.genres?.join(', ')]
      .filter(Boolean)
      .join(' • ');
    modalContent.appendChild(meta);

    if (data.movie.overview) {
      const overview = document.createElement('p');
      overview.textContent = data.movie.overview;
      modalContent.appendChild(overview);
    }

    if (data.similar_movies?.length) {
      const similarHeader = document.createElement('h4');
      similarHeader.textContent = 'Similar titles';
      modalContent.appendChild(similarHeader);

      const list = document.createElement('div');
      list.className = 'similar-list';
      data.similar_movies.slice(0, 8).forEach((movie) => {
        const item = document.createElement('div');
        item.className = 'similar-item';
        item.textContent = `${movie.title} (${movie.year ?? '—'})`;
        list.appendChild(item);
      });
      modalContent.appendChild(list);
    }
  } catch (error) {
    console.error(error);
    modalContent.innerHTML = `<p class="error">${error.message}</p>`;
  }
}

function closeModal() {
  modal.setAttribute('aria-hidden', 'true');
  modalContent.innerHTML = '';
}

function handleCardClick(event) {
  const button = event.target.closest('[data-movie-id]');
  if (!button) return;
  const movieId = button.dataset.movieId;
  openMovieModal(movieId);
}

searchForm.addEventListener('submit', handleSearch);
recommendForm.addEventListener('submit', handleRecommend);
resultsGrid.addEventListener('click', handleCardClick);
exploreContainer.addEventListener('click', handleCardClick);
modalClose.addEventListener('click', closeModal);
modalCloseButton.addEventListener('click', closeModal);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeModal();
  }
});

loadExploreRows();
