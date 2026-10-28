<script setup lang="ts">
import { useBoolean } from "../../hooks/useBoolean";
import SearchModal from "./components/SearchModal.vue";
import Search from "~icons/lucide/search";

const { bool: show, toggle } = useBoolean();
function handleSearch() {
  toggle();
}
</script>

<template>
  <div>
    <div
      class="search-container flex-c cursor-pointer navbar-bg-hover"
      @click="handleSearch"
    >
      <Search />
    </div>
    <SearchModal v-model:value="show" />
  </div>
</template>
