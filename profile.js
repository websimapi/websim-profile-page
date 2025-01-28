async function getUsername() {
  // First try to get username from URL (e.g., @username)
  const urlParams = new URLSearchParams(window.location.search);
  let username = urlParams.get('user');
  
  if (!username) {
    try {
      // If no username in URL, try to get the project creator
      const creator = await window.websim.getCreatedBy();
      if (creator && creator.username) {
        username = creator.username;
      } else {
        // If no project creator, fallback to current user
        const currentUser = await window.websim.getUser();
        username = currentUser.username;
      }
    } catch (error) {
      console.error('Error getting username:', error);
      // Fallback to current user
      const currentUser = await window.websim.getUser();
      username = currentUser.username;
    }
  }
  
  return username.replace('@', '');
}

async function loadUserProfile(username) {
  try {
    // Fetch user details
    const response = await fetch(`/api/v1/users/${username}`);
    const { user } = await response.json();
    
    if (!user) {
      throw new Error('User not found');
    }

    // Update profile information
    document.getElementById('username').textContent = user.username;
    document.getElementById('description').textContent = user.description || '';
    document.querySelector('.avatar').src = `https://images.websim.ai/avatar/${user.username}`;

    // Update social links
    if (user.twitter) {
      document.getElementById('twitter-link').href = `https://twitter.com/${user.twitter}`;
      document.getElementById('twitter-link').textContent = `@${user.twitter}`;
    } else {
      document.getElementById('twitter-container').style.display = 'none';
    }

    if (user.discord_username) {
      document.getElementById('discord-username').textContent = user.discord_username;
    } else {
      document.getElementById('discord-container').style.display = 'none';
    }

    // Load stats
    const statsResponse = await fetch(`/api/v1/users/${username}/stats`);
    const { stats } = await statsResponse.json();
    document.getElementById('total-likes').textContent = stats.total_likes.toLocaleString();
    document.getElementById('total-views').textContent = stats.total_views.toLocaleString();

    // Load followers count
    const followersResponse = await fetch(`/api/v1/users/${username}/followers?count=true`);
    const { followers } = await followersResponse.json();
    document.getElementById('followers-count').textContent = followers.meta.count.toLocaleString();

    // Load following count
    const followingResponse = await fetch(`/api/v1/users/${username}/following?count=true`);
    const { following } = await followingResponse.json();
    document.getElementById('following-count').textContent = following.meta.count.toLocaleString();

    // Setup follow button
    await setupFollowButton(username);

    // Setup fork button
    await setupForkButton(username);

    // Load projects
    loadUserProjects(username);

    // Add stat click handlers
    addStatClickHandlers(username);
    
  } catch (error) {
    console.error('Error loading profile:', error);
  }
}

async function setupFollowButton(username) {
  const followBtn = document.getElementById('follow-btn');
  const currentUser = await window.websim.getUser();
  
  // Hide follow button if viewing own profile
  if (currentUser && currentUser.username === username) {
    followBtn.style.display = 'none';
    return;
  }

  // Check if already following
  const response = await fetch(`/api/v1/users/${username}/followers`);
  const { followers } = await response.json();
  const isFollowing = followers.data.some(f => 
    currentUser && f.follow.user.username === currentUser.username
  );

  updateFollowButtonState(followBtn, isFollowing);

  followBtn.addEventListener('click', async () => {
    if (!currentUser) {
      // Handle not logged in state
      window.location.href = '/login';
      return;
    }

    try {
      if (followBtn.classList.contains('following')) {
        await fetch(`/api/v1/users/${username}/follow`, { method: 'DELETE' });
        updateFollowButtonState(followBtn, false);
      } else {
        await fetch(`/api/v1/users/${username}/follow`, { method: 'POST' });
        updateFollowButtonState(followBtn, true);
      }
    } catch (error) {
      console.error('Error updating follow status:', error);
    }
  });
}

function updateFollowButtonState(button, isFollowing) {
  if (isFollowing) {
    button.classList.add('following');
    button.textContent = 'Following';
  } else {
    button.classList.remove('following');
    button.textContent = 'Follow';
  }
}

async function setupForkButton(username) {
  const currentUser = await window.websim.getUser();
  const currentProject = await window.websim.getCurrentProject();
  
  // Only show fork button if viewing someone else's profile and there's a current project
  if (currentUser && currentProject && currentUser.username !== username) {
    const actionButtons = document.querySelector('.action-buttons');
    const forkButton = document.createElement('button');
    forkButton.className = 'fork-button';
    forkButton.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
        <path d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
      </svg>
      Fork
    `;
    
    forkButton.addEventListener('click', async () => {
      try {
        if (forkButton.classList.contains('forking')) return;
        
        forkButton.classList.add('forking');
        forkButton.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
            <path d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
          </svg>
          Forking...
        `;
        
        // Call the websim fork method
        const forkedProject = await window.websim.fork();
        
        // Redirect to the new forked project
        if (forkedProject && forkedProject.id) {
          window.location.href = `/p/${forkedProject.id}`;
        }
      } catch (error) {
        console.error('Error forking project:', error);
        forkButton.classList.remove('forking');
        forkButton.textContent = 'Fork';
      }
    });
    
    actionButtons.appendChild(forkButton);
  }
}

async function loadUserProjects(username, after = null) {
  try {
    const params = new URLSearchParams({
      posted: 'true',
      sort_by: 'created_at',
      sort_order: 'desc',
      first: '12' // Load 12 projects at a time
    });
    
    if (after) {
      params.append('after', after);
    }

    const response = await fetch(`/api/v1/users/${username}/projects?${params}`);
    const { projects } = await response.json();
    
    const projectsGrid = document.getElementById('projects-grid');
    
    // If this is the first load (no 'after' cursor), clear the grid
    if (!after) {
      projectsGrid.innerHTML = '';
    }

    if (projects.data.length === 0 && !after) {
      projectsGrid.innerHTML = `
        <div class="no-projects">
          <p>No projects yet!</p>
        </div>`;
      return;
    }

    // Add new projects to the grid
    projects.data.forEach(({ project, project_revision, site }) => {
      const projectCard = createProjectCard(project, project_revision, site);
      projectsGrid.appendChild(projectCard);
    });

    // Update or remove the load more button based on whether there are more results
    updateLoadMoreButton(username, projects.meta.has_next_page, projects.data[projects.data.length - 1]?.cursor);

  } catch (error) {
    console.error('Error loading projects:', error);
  }
}

function updateLoadMoreButton(username, hasNextPage, lastCursor) {
  let loadMoreBtn = document.getElementById('load-more-btn');
  
  if (!loadMoreBtn) {
    loadMoreBtn = document.createElement('button');
    loadMoreBtn.id = 'load-more-btn';
    loadMoreBtn.className = 'load-more-button';
    document.querySelector('.projects-container').appendChild(loadMoreBtn);
  }

  if (hasNextPage) {
    loadMoreBtn.style.display = 'block';
    loadMoreBtn.textContent = 'Load More';
    loadMoreBtn.disabled = false;
    
    // Update click handler
    loadMoreBtn.onclick = () => {
      loadMoreBtn.textContent = 'Loading...';
      loadMoreBtn.disabled = true;
      loadUserProjects(username, lastCursor);
    };
  } else {
    loadMoreBtn.style.display = 'none';
  }
}

function createProjectCard(project, revision, site) {
  const card = document.createElement('a');
  card.href = `https://websim.ai/p/${project.id}`;
  card.className = 'project-card';

  const imageUrl = revision.current_screenshot_url || 
    (site ? `https://images.websim.ai/v1/site/${site.id}/600` : '');
  
  const createdDate = new Date(project.created_at).toLocaleDateString();

  card.innerHTML = `
    <img class="project-image" src="${imageUrl}" alt="${project.title || 'Project preview'}" 
         onerror="this.src='data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%23999999\'%3E%3Cpath d=\'M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z\'/%3E%3C/svg%3E'">
    <div class="project-info">
      <h3 class="project-title">${project.title || 'Untitled Project'}</h3>
      <p class="project-description">${project.description || ''}</p>
      <div class="project-meta">
        <span class="project-date">${createdDate}</span>
        <div class="project-stats">
          <div class="project-stat">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z" />
            </svg>
            ${project.stats.likes}
          </div>
          <div class="project-stat">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
              <path fill-rule="evenodd" d="M1.323 11.447C2.811 6.976 7.028 3.75 12.001 3.75c4.97 0 9.185 3.223 10.675 7.69.12.362.12.752 0 1.113-1.487 4.471-5.705 7.697-10.677 7.697-4.97 0-9.186-3.223-10.675-7.69a1.762 1.762 0 010-1.113zM17.25 12a5.25 5.25 0 11-10.5 0 5.25 5.25 0 0110.5 0z" clip-rule="evenodd" />
              <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" />
            </svg>
            ${project.stats.views}
          </div>
        </div>
      </div>
    </div>
  `;

  return card;
}

let currentUsersList = null;
let currentLoadMoreFunction = null;

function showModal() {
  document.getElementById('modal-overlay').style.display = 'flex';
}

function hideModal() {
  document.getElementById('modal-overlay').style.display = 'none';
  document.getElementById('users-list').innerHTML = '';
  currentUsersList = null;
  currentLoadMoreFunction = null;
}

function createUserItem(user) {
  const userItem = document.createElement('a');
  userItem.href = `https://websim.ai/@${user.username}`;
  userItem.className = 'user-item';
  
  userItem.innerHTML = `
    <img src="https://images.websim.ai/avatar/${user.username}" alt="${user.username}'s avatar">
    <div class="user-item-info">
      <div class="user-item-name">@${user.username}</div>
      ${user.description ? `<div class="user-item-bio">${user.description}</div>` : ''}
    </div>
  `;
  
  return userItem;
}

async function loadFollowers(username, after = null) {
  const params = new URLSearchParams({
    first: '20'
  });
  
  if (after) {
    params.append('after', after);
  }

  const response = await fetch(`/api/v1/users/${username}/followers?${params}`);
  const { followers } = await response.json();
  
  return followers;
}

async function loadFollowing(username, after = null) {
  const params = new URLSearchParams({
    first: '20'
  });
  
  if (after) {
    params.append('after', after);
  }

  const response = await fetch(`/api/v1/users/${username}/following?${params}`);
  const { following } = await response.json();
  
  return following;
}

function showUserList(title, users, loadMore) {
  const modalTitle = document.getElementById('modal-title');
  modalTitle.textContent = title;
  
  const usersList = document.getElementById('users-list');
  usersList.innerHTML = '';
  
  users.data.forEach(item => {
    const user = item.follow.user;
    usersList.appendChild(createUserItem(user));
  });
  
  if (users.meta.has_next_page) {
    const loadMoreBtn = document.createElement('button');
    loadMoreBtn.className = 'load-more-users';
    loadMoreBtn.textContent = 'Load More';
    loadMoreBtn.onclick = () => {
      loadMoreBtn.textContent = 'Loading...';
      loadMoreBtn.disabled = true;
      loadMore(users.data[users.data.length - 1].cursor);
    };
    usersList.appendChild(loadMoreBtn);
  }
  
  showModal();
}

function addStatClickHandlers(username) {
  const followersCount = document.getElementById('followers-count').parentElement;
  const followingCount = document.getElementById('following-count').parentElement;

  followersCount.addEventListener('click', async () => {
    const followers = await loadFollowers(username);
    showUserList('Followers', followers, async (after) => {
      const moreFollowers = await loadFollowers(username, after);
      showUserList('Followers', moreFollowers, arguments.callee);
    });
  });

  followingCount.addEventListener('click', async () => {
    const following = await loadFollowing(username);
    showUserList('Following', following, async (after) => {
      const moreFollowing = await loadFollowing(username, after);
      showUserList('Following', moreFollowing, arguments.callee);
    });
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const username = await getUsername();
  loadUserProfile(username);

  // Add event listeners for modal close
  document.getElementById('modal-close').addEventListener('click', hideModal);
  
  // Optionally close modal when clicking overlay
  document.getElementById('modal-overlay').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      hideModal();
    }
  });
});