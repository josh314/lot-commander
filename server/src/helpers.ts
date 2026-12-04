import type { Query } from 'mongoose'

/**********************************************
 * Utility functions
 * ========================
 *
 *********/

function snake2Camel( str: string ) {
  return str.split('_').map( (s, idx) => idx ? s.slice(0,1).toUpperCase() + s.slice(1) : s ).join('')
}

/**********************************************
 * MongoDB Query helpers
 * ========================
 *
 *********/

export function populationPathsFromQuery( qps: Record<string, string> ): string[] {

  const populationPaths = []

  for( const [ key, value ] of Object.entries( qps ) ) {

    const m = key.match(/^populate_(.*)/)

    if( m && parseInt(value) ) {

      const key = snake2Camel( m[1] )

      populationPaths.push( key )

    }

  }

  return populationPaths

}

//Note: that this only supports two levels of the path, i.e. 'shipment' & 'shipment.palletsReceived'.
// If we have a reason to go deeper, we'll need to put together some sort of recursive solution.
export function appendPopulationQueries<Q extends Query<unknown,unknown>>( query: Q, populationPaths: string[] ): Q {

  const populationSets = populationPaths.reduce( ( acc, path: string ) => {

    const dotIdx = path.indexOf('.')

    const { parentPath, childPath } = dotIdx > -1 ? { parentPath: path.slice( 0, dotIdx ), childPath: path.slice( dotIdx + 1 ) } : { parentPath: path }

    if( parentPath ) {

      let childPathSet = acc.get( parentPath )

      if( !childPathSet ) {

        childPathSet = new Set()
        acc.set( parentPath, childPathSet )

      }

      childPathSet.add( childPath )

    }

    return acc
  }, new Map<string, Set<string|undefined>>(), )


  const pathObjects = []
  for( const [ parentPath, childPathSet ] of populationSets.entries() ) {
    // filter out empty childpaths. this removes, e.g. 'shipment' if 'shipment.palletsReceived' exists
    const _childPathList = [ ...childPathSet ].filter(_=>_)

    if( _childPathList.length ) {

      // for each child path, add a two level deep population object
      _childPathList.forEach( _cp => pathObjects.push( { path: parentPath, populate: { path: _cp } } ) )

    }
    else { // if no child paths at all, add a one-level deep population object
      pathObjects.push( { path: parentPath } )
    }
  }

  return query.populate( pathObjects ) as Q

}

