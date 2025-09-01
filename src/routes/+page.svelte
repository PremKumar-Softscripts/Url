<script lang="ts">
  import { onMount } from 'svelte';
  import { sanityClient } from '$lib/sanity';

  // Types
  export type UrlItem = {
    _id?: string;
    _type: 'Url';
    title: string;
    description: string;
    tags: { _key: string; _ref: string; _type: 'reference' }[];
    url: string;
    publishedAt: string;
  };

  export type TagItem = {
    _id?: string;
    _type: 'tag';
    name: string;
  };

  export type UrlWithResolvedTags = Omit<UrlItem, 'tags'> & {
    tags: TagItem[];
  };

  // State
  export let data: { urls: UrlWithResolvedTags[] };
  let urls: UrlWithResolvedTags[] = [];
  let filteredUrls: UrlWithResolvedTags[] = [];
  let tags: TagItem[] = [];
  let searchTerm = '';
  let selectedTagIds: string[] = [];
  let editingUrl: UrlWithResolvedTags | null = null;
  let editingTag: TagItem | null = null;
  let showUrlModal = false;
  let showTagModal = false;
  let urlFormData: Partial<UrlItem> = {
    title: '',
    description: '',
    tags: [],
    url: '',
    publishedAt: new Date().toISOString()
  };
  let tagFormData: Partial<TagItem> = {
    name: ''
  };

  // Initialize
  onMount(async () => {
    urls = data.urls;
    filteredUrls = urls;
    await loadTags();
  });

  // Load all tags
  async function loadTags() {
    const query = `*[_type == "tag"] | order(name asc)`;
    tags = await sanityClient.fetch(query);
  }

  // Filter URLs based on search term and selected tags
  function filterUrls() {
    filteredUrls = urls.filter(url => {
      const matchesSearch = url.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           url.description.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesTags = selectedTagIds.length === 0 || 
                         selectedTagIds.every(tagId => 
                           url.tags.some(tag => tag._id === tagId));
      
      return matchesSearch && matchesTags;
    });
  }

  // Handle search input
  function handleSearch(e: Event) {
    searchTerm = (e.target as HTMLInputElement).value;
    filterUrls();
  }

  // Handle tag selection
  function toggleTag(tagId: string) {
    if (selectedTagIds.includes(tagId)) {
      selectedTagIds = selectedTagIds.filter(id => id !== tagId);
    } else {
      selectedTagIds = [...selectedTagIds, tagId];
    }
    filterUrls();
  }

  // Reset filters
  function resetFilters() {
    searchTerm = '';
    selectedTagIds = [];
    filterUrls();
  }

  // Open modal for adding new URL
  function openAddUrlModal() {
    editingUrl = null;
    urlFormData = {
      title: '',
      description: '',
      tags: [],
      url: '',
      publishedAt: new Date().toISOString()
    };
    showUrlModal = true;
  }

  // Open modal for editing URL
  function openEditUrlModal(url: UrlWithResolvedTags) {
    editingUrl = url;
    urlFormData = {
      title: url.title,
      description: url.description,
      tags: url.tags.map(tag => ({
        _key: `${tag._id}-${Date.now()}`,
        _ref: tag._id,
        _type: 'reference'
      })),
      url: url.url,
      publishedAt: url.publishedAt
    };
    showUrlModal = true;
  }

  // Close URL modal
  function closeUrlModal() {
    showUrlModal = false;
  }

  // Open modal for adding new Tag
  function openAddTagModal() {
    editingTag = null;
    tagFormData = {
      name: ''
    };
    showTagModal = true;
  }

  // Open modal for editing Tag
  function openEditTagModal(tag: TagItem) {
    editingTag = tag;
    tagFormData = {
      name: tag.name
    };
    showTagModal = true;
  }

  // Close Tag modal
  function closeTagModal() {
    showTagModal = false;
  }

  // Handle URL form input changes
  function handleUrlInputChange(e: Event, field: keyof UrlItem) {
    urlFormData = {
      ...urlFormData,
      [field]: (e.target as HTMLInputElement | HTMLTextAreaElement).value
    };
  }

  // Handle tag selection in URL form
  function handleTagSelection(tagId: string) {
    const tagRefs = urlFormData.tags || [];
    const existingIndex = tagRefs.findIndex(ref => ref._ref === tagId);
    
    if (existingIndex >= 0) {
      // Remove tag
      urlFormData.tags = tagRefs.filter(ref => ref._ref !== tagId);
    } else {
      // Add tag
      urlFormData.tags = [
        ...tagRefs,
        {
          _key: `${tagId}-${Date.now()}`,
          _ref: tagId,
          _type: 'reference'
        }
      ];
    }
  }

  // Handle tag form input changes
  function handleTagInputChange(e: Event) {
    tagFormData = {
      ...tagFormData,
      name: (e.target as HTMLInputElement).value
    };
  }

  // Submit URL form (create or update)
  async function submitUrlForm() {
    try {
      if (editingUrl && editingUrl._id) {
        // Update existing URL
        await sanityClient
          .patch(editingUrl._id)
          .set({
            title: urlFormData.title,
            description: urlFormData.description,
            tags: urlFormData.tags,
            url: urlFormData.url,
            publishedAt: urlFormData.publishedAt
          })
          .commit();
      } else {
        // Create new URL
        await sanityClient.create({
          _type: 'Url',
          title: urlFormData.title,
          description: urlFormData.description,
          tags: urlFormData.tags,
          url: urlFormData.url,
          publishedAt: urlFormData.publishedAt
        });
      }
      
      // Refresh data
      const urlsQuery = `*[_type == "Url"]{
        _id,
        title,
        description,
        "tags": tags[]->{
          _id,
          name
        },
        url,
        publishedAt
      } | order(publishedAt desc)`;
      
      urls = await sanityClient.fetch(urlsQuery);
      filteredUrls = urls;
      closeUrlModal();
    } catch (error) {
      console.error('Error saving URL:', error);
      alert('Error saving URL. Check console for details.');
    }
  }

  // Submit Tag form (create or update)
  async function submitTagForm() {
    try {
      if (editingTag && editingTag._id) {
        // Update existing Tag
        await sanityClient
          .patch(editingTag._id)
          .set({
            name: tagFormData.name
          })
          .commit();
      } else {
        // Create new Tag
        await sanityClient.create({
          _type: 'tag',
          name: tagFormData.name
        });
      }
      
      // Refresh tags
      await loadTags();
      closeTagModal();
    } catch (error) {
      console.error('Error saving Tag:', error);
      alert('Error saving Tag. Check console for details.');
    }
  }

  // Delete URL
  async function deleteUrl(url: UrlWithResolvedTags) {
    if (!url._id || !confirm('Are you sure you want to delete this URL?')) return;
    
    try {
      await sanityClient.delete(url._id);
      
      // Refresh data
      const urlsQuery = `*[_type == "Url"]{
        _id,
        title,
        description,
        "tags": tags[]->{
          _id,
          name
        },
        url,
        publishedAt
      } | order(publishedAt desc)`;
      
      urls = await sanityClient.fetch(urlsQuery);
      filteredUrls = urls;
    } catch (error) {
      console.error('Error deleting URL:', error);
      alert('Error deleting URL. Check console for details.');
    }
  }

  // Delete Tag
  async function deleteTag(tag: TagItem) {
    if (!tag._id || !confirm('Are you sure you want to delete this tag? This will remove it from all URLs.')) return;
    
    try {
      // First, remove this tag from all URLs that reference it
      const urlsWithThisTag = await sanityClient.fetch(
        `*[_type == "Url" && references($tagId)]`,
        { tagId: tag._id }
      );
      
      // Remove the tag reference from each URL
      for (const url of urlsWithThisTag) {
        await sanityClient
          .patch(url._id)
          .set({
            tags: url.tags.filter((t: any) => t._ref !== tag._id)
          })
          .commit();
      }
      
      // Now delete the tag itself
      await sanityClient.delete(tag._id);
      
      // Refresh data
      const urlsQuery = `*[_type == "Url"]{
        _id,
        title,
        description,
        "tags": tags[]->{
          _id,
          name
        },
        url,
        publishedAt
      } | order(publishedAt desc)`;
      
      urls = await sanityClient.fetch(urlsQuery);
      filteredUrls = urls;
      await loadTags();
    } catch (error) {
      console.error('Error deleting Tag:', error);
      alert('Error deleting Tag. Check console for details.');
    }
  }
</script>

<svelte:head>
  <title>URL Manager</title>
</svelte:head>

<div class="container">
  <header>
    <h1>URL Manager</h1>
    <div class="header-actions">
      <button on:click={openAddUrlModal} class="primary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        Add URL
      </button>
      <button on:click={openAddTagModal} class="secondary">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M7 7H7.01M7 3H12.028C12.2751 3 12.5169 3.07719 12.716 3.22061L19.688 8.22061C19.882 8.36073 20 8.58127 20 8.816V20C20 20.5523 19.5523 21 19 21H5C4.44772 21 4 20.5523 4 20V4C4 3.44772 4.44772 3 5 3H7Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        Manage Tags
      </button>
    </div>
  </header>
  
  <!-- Controls -->
  <div class="controls">
    <div class="search-box">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M21 21L15 15M17 10C17 13.866 13.866 17 10 17C6.13401 17 3 13.866 3 10C3 6.13401 6.13401 3 10 3C13.866 3 17 6.13401 17 10Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <input 
        type="text" 
        placeholder="Search by title or description..." 
        value={searchTerm}
        on:input={handleSearch}
      />
    </div>
    
    <div class="tags-filter">
      <h3>Filter by Tags:</h3>
      <div class="tags-list">
        {#each tags as tag}
          <button 
            class:selected={selectedTagIds.includes(tag._id)}
            on:click={() => toggleTag(tag._id)}
          >
            {tag.name}
          </button>
        {/each}
      </div>
    </div>
    
    <div class="actions">
      <button on:click={resetFilters} class="secondary">Reset Filters</button>
    </div>
  </div>
  
  <!-- Results count -->
  <div class="results-info">
    <p>Showing {filteredUrls.length} of {urls.length} URLs</p>
  </div>
  
  <!-- URL List -->
  <div class="urls-list">
    {#each filteredUrls as url (url._id || url.url)}
      <div class="url-card">
        <div class="url-content">
          <h3><a href={url.url} target="_blank" rel="noopener">{url.title}</a></h3>
          <p>{url.description}</p>
          <div class="url-meta">
            <div class="tags">
              {#each url.tags as tag}
                <span class="tag" on:click={() => toggleTag(tag._id)}>{tag.name}</span>
              {/each}
            </div>
            <small>Added: {new Date(url.publishedAt).toLocaleString()}</small>
          </div>
        </div>
        <div class="url-actions">
          <button on:click={() => openEditUrlModal(url)} class="icon-btn" title="Edit">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M11 4H4C3.44772 4 3 4.44772 3 5V20C3 20.5523 3.44772 21 4 21H19C19.5523 21 20 20.5523 20 20V13M18.4142 5.41421C19.1953 4.63316 20.4616 4.63316 21.2426 5.41421C22.0237 6.19526 22.0237 7.46159 21.2426 8.24264L12.3431 17.1421L8 18L8.85786 13.6568L18.4142 5.41421Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <button on:click={() => deleteUrl(url)} class="icon-btn danger" title="Delete">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M4 7H20M10 11V17M14 11V17M5 7L6 19C6 19.5304 6.21071 20.0391 6.58579 20.4142C6.96086 20.7893 7.46957 21 8 21H16C16.5304 21 17.0391 20.7893 17.4142 20.4142C17.7893 20.0391 18 19.5304 18 19L19 7M9 7V4C9 3.73478 9.10536 3.48043 9.29289 3.29289C9.48043 3.10536 9.73478 3 10 3H14C14.2652 3 14.5196 3.10536 14.7071 3.29289C14.8946 3.48043 15 3.73478 15 4V7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>
    {:else}
      <div class="empty-state">
        <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 8V12M12 16H12.01M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <p>No URLs found. {searchTerm || selectedTagIds.length > 0 ? 'Try adjusting your filters.' : 'Add a new URL to get started.'}</p>
      </div>
    {/each}
  </div>
</div>

<!-- Modal for Add/Edit URL -->
{#if showUrlModal}
  <div class="modal-backdrop" on:click={closeUrlModal}>
    <div class="modal" on:click|stopPropagation>
      <h2>{editingUrl ? 'Edit URL' : 'Add New URL'}</h2>
      
      <form on:submit|preventDefault={submitUrlForm}>
        <div class="form-group">
          <label for="title">Title *</label>
          <input 
            id="title"
            type="text" 
            value={urlFormData.title}
            on:input={(e) => handleUrlInputChange(e, 'title')}
            required
          />
        </div>
        
        <div class="form-group">
          <label for="description">Description</label>
          <textarea 
            id="description"
            value={urlFormData.description}
            on:input={(e) => handleUrlInputChange(e, 'description')}
            rows={3}
          ></textarea>
        </div>
        
        <div class="form-group">
          <label for="url">URL *</label>
          <input 
            id="url"
            type="url" 
            value={urlFormData.url}
            on:input={(e) => handleUrlInputChange(e, 'url')}
            required
          />
        </div>
        
        <div class="form-group">
          <label>Tags</label>
          <div class="tag-selection">
            {#each tags as tag}
              <label class="tag-checkbox">
                <input 
                  type="checkbox" 
                  checked={urlFormData.tags?.some(t => t._ref === tag._id)}
                  on:change={() => handleTagSelection(tag._id)}
                />
                <span>{tag.name}</span>
              </label>
            {/each}
          </div>
        </div>
        
        <div class="form-actions">
          <button type="button" on:click={closeUrlModal} class="secondary">Cancel</button>
          <button type="submit">{editingUrl ? 'Update' : 'Create'} URL</button>
        </div>
      </form>
    </div>
  </div>
{/if}

<!-- Modal for Add/Edit Tag -->
{#if showTagModal}
  <div class="modal-backdrop" on:click={closeTagModal}>
    <div class="modal" on:click|stopPropagation>
      <h2>{editingTag ? 'Edit Tag' : 'Add New Tag'}</h2>
      
      <form on:submit|preventDefault={submitTagForm}>
        <div class="form-group">
          <label for="tagName">Tag Name *</label>
          <input 
            id="tagName"
            type="text" 
            value={tagFormData.name}
            on:input={handleTagInputChange}
            required
          />
        </div>
        
        <div class="form-actions">
          <button type="button" on:click={closeTagModal} class="secondary">Cancel</button>
          <button type="submit">{editingTag ? 'Update' : 'Create'} Tag</button>
        </div>
      </form>
      
      {#if tags.length > 0}
        <div class="existing-tags">
          <h3>Existing Tags</h3>
          <div class="tags-list">
            {#each tags as tag}
              <div class="tag-item">
                <span>{tag.name}</span>
                <div class="tag-actions">
                  <button on:click={() => openEditTagModal(tag)} class="icon-btn" title="Edit">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M11 4H4C3.44772 4 3 4.44772 3 5V20C3 20.5523 3.44772 21 4 21H19C19.5523 21 20 20.5523 20 20V13M18.4142 5.41421C19.1953 4.63316 20.4616 4.63316 21.2426 5.41421C22.0237 6.19526 22.0237 7.46159 21.2426 8.24264L12.3431 17.1421L8 18L8.85786 13.6568L18.4142 5.41421Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                  <button on:click={() => deleteTag(tag)} class="icon-btn danger" title="Delete">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M4 7H20M10 11V17M14 11V17M5 7L6 19C6 19.5304 6.21071 20.0391 6.58579 20.4142C6.96086 20.7893 7.46957 21 8 21H16C16.5304 21 17.0391 20.7893 17.4142 20.4142C17.7893 20.0391 18 19.5304 18 19L19 7M9 7V4C9 3.73478 9.10536 3.48043 9.29289 3.29289C9.48043 3.10536 9.73478 3 10 3H14C14.2652 3 14.5196 3.10536 14.7071 3.29289C14.8946 3.48043 15 3.73478 15 4V7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                  </button>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  :global(*) {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  :global(body) {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    line-height: 1.6;
    color: #1a1a1a;
    background-color: #f8fafc;
    padding: 0;
  }

  .container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 24px;
  }

  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 32px;
    padding-bottom: 16px;
    border-bottom: 1px solid #e2e8f0;
  }

  h1 {
    color: #1e293b;
    font-size: 2.25rem;
    font-weight: 800;
    background: linear-gradient(90deg, #3b82f6, #6366f1);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .header-actions {
    display: flex;
    gap: 12px;
  }

  /* Controls */
  .controls {
    background: white;
    padding: 24px;
    border-radius: 16px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03);
    margin-bottom: 24px;
    border: 1px solid #e2e8f0;
  }

  .search-box {
    position: relative;
    margin-bottom: 20px;
  }

  .search-box svg {
    position: absolute;
    left: 16px;
    top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
  }

  .search-box input {
    width: 100%;
    padding: 12px 16px 12px 48px;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    font-size: 16px;
    background: #f8fafc;
    transition: all 0.2s;
  }

  .search-box input:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    background: white;
  }

  .tags-filter h3 {
    margin-bottom: 12px;
    font-size: 16px;
    font-weight: 600;
    color: #475569;
  }

  .tags-list {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 20px;
  }

  .tags-list button {
    padding: 8px 16px;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    border-radius: 20px;
    cursor: pointer;
    font-size: 14px;
    transition: all 0.2s;
    color: #475569;
    font-weight: 500;
  }

  .tags-list button:hover {
    background: #e2e8f0;
    transform: translateY(-1px);
  }

  .tags-list button.selected {
    background: #3b82f6;
    color: white;
    border-color: #3b82f6;
    box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.3);
  }

  .actions {
    display: flex;
    gap: 12px;
  }

  button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 20px;
    background: #64748b;
    color: white;
    border: none;
    border-radius: 10px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 500;
    transition: all 0.2s;
  }

  button:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
  }

  button.primary {
    background: #3b82f6;
  }

  button.primary:hover {
    background: #2563eb;
    box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.4);
  }

  button.secondary {
    background: #94a3b8;
  }

  button.secondary:hover {
    background: #64748b;
  }

  button.danger {
    background: #ef4444;
  }

  button.danger:hover {
    background: #dc2626;
    box-shadow: 0 4px 6px -1px rgba(239, 68, 68, 0.4);
  }

  button.icon-btn {
    padding: 8px;
    border-radius: 8px;
  }

  /* Results info */
  .results-info {
    margin-bottom: 16px;
    color: #64748b;
    font-size: 14px;
  }

  /* URL List */
  .urls-list {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .url-card {
    background: white;
    border-radius: 16px;
    padding: 24px;
    box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.05);
    display: flex;
    justify-content: space-between;
    gap: 20px;
    border: 1px solid #e2e8f0;
    transition: all 0.2s;
  }

  .url-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08);
  }

  .url-content {
    flex: 1;
  }

  .url-content h3 a {
    color: #1e293b;
    text-decoration: none;
    font-size: 18px;
    font-weight: 600;
    transition: color 0.2s;
  }

  .url-content h3 a:hover {
    color: #3b82f6;
  }

  .url-content p {
    color: #64748b;
    margin: 8px 0;
    line-height: 1.5;
  }

  .url-meta {
    margin-top: 16px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .tags {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .tag {
    background: #f1f5f9;
    padding: 4px 12px;
    border-radius: 12px;
    font-size: 12px;
    cursor: pointer;
    color: #475569;
    font-weight: 500;
    transition: all 0.2s;
  }

  .tag:hover {
    background: #e2e8f0;
    transform: translateY(-1px);
  }

  .url-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .empty-state {
    text-align: center;
    padding: 60px 40px;
    background: white;
    border-radius: 16px;
    box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.05);
    border: 1px solid #e2e8f0;
  }

  .empty-state svg {
    color: #cbd5e1;
    margin-bottom: 16px;
  }

  .empty-state p {
    color: #64748b;
    font-size: 16px;
  }

  /* Modal */
  .modal-backdrop {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(15, 23, 42, 0.7);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 1000;
    backdrop-filter: blur(4px);
  }

  .modal {
    background: white;
    padding: 32px;
    border-radius: 16px;
    width: 90%;
    max-width: 500px;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  }

  .modal h2 {
    margin-bottom: 24px;
    color: #1e293b;
    font-size: 24px;
    font-weight: 700;
  }

  .form-group {
    margin-bottom: 20px;
  }

  .form-group label {
    display: block;
    margin-bottom: 8px;
    font-weight: 500;
    color: #374151;
  }

  .form-group input,
  .form-group textarea {
    width: 100%;
    padding: 12px 16px;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    font-size: 16px;
    transition: all 0.2s;
    background: #f9fafb;
  }

  .form-group input:focus,
  .form-group textarea:focus {
    outline: none;
    border-color: #3b82f6;
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    background: white;
  }

  .tag-selection {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }

  .tag-checkbox {
    display: flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    padding: 8px 12px;
    background: #f3f4f6;
    border-radius: 8px;
    transition: all 0.2s;
  }

  .tag-checkbox:hover {
    background: #e5e7eb;
  }

  .tag-checkbox input[type="checkbox"] {
    margin: 0;
  }

  .existing-tags {
    margin-top: 32px;
    padding-top: 24px;
    border-top: 1px solid #e5e7eb;
  }

  .existing-tags h3 {
    margin-bottom: 16px;
    color: #374151;
    font-size: 18px;
    font-weight: 600;
  }

  .tag-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    background: #f9fafb;
    border-radius: 10px;
    margin-bottom: 8px;
    border: 1px solid #e5e7eb;
  }

  .tag-actions {
    display: flex;
    gap: 6px;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 24px;
  }
</style>